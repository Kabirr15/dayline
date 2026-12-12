export function validateDatabaseUrl(value: unknown): string {
  if (typeof value === 'string') {
    const url = URL.parse(value);
    if (
      url &&
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      url.hostname &&
      url.pathname.length > 1
    )
      return value;
  }
  throw new Error('DATABASE_URL must be a PostgreSQL URL with a database name');
}

export function validateEnvironment(env: Record<string, unknown>) {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  const secret = env.JWT_SECRET;
  if (
    typeof secret !== 'string' ||
    Buffer.byteLength(secret.trim()) < 32 ||
    secret.startsWith('replace-')
  ) {
    throw new Error(
      'JWT_SECRET must contain at least 32 bytes and must not be a placeholder',
    );
  }
  const expiresIn = Number(env.JWT_EXPIRES_IN_SECONDS ?? 900);
  if (!Number.isInteger(expiresIn) || expiresIn < 1 || expiresIn > 86400) {
    throw new Error(
      'JWT_EXPIRES_IN_SECONDS must be an integer from 1 to 86400',
    );
  }
  const defaultOrigins =
    env.NODE_ENV === 'production'
      ? ''
      : 'http://localhost:5173,http://127.0.0.1:5173';
  const configuredOrigins = env.CORS_ORIGINS ?? defaultOrigins;
  if (typeof configuredOrigins !== 'string')
    throw new Error('CORS_ORIGINS must be a string');
  const origins = configuredOrigins
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  for (const origin of origins) {
    const url = URL.parse(origin);
    if (
      !url ||
      !['http:', 'https:'].includes(url.protocol) ||
      origin !== url.origin
    ) {
      throw new Error('CORS_ORIGINS must contain HTTP origins without paths');
    }
  }
  return {
    ...env,
    PORT: port,
    DATABASE_URL: validateDatabaseUrl(env.DATABASE_URL),
    JWT_SECRET: secret,
    JWT_EXPIRES_IN_SECONDS: expiresIn,
    CORS_ORIGINS: origins,
  };
}
