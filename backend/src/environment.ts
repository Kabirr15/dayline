export function validateDatabaseUrl(value: unknown): string {
  if (typeof value === 'string') {
    const url = URL.parse(value);
    if (
      url &&
      ['postgres:', 'postgresql:'].includes(url.protocol) &&
      url.hostname &&
      url.pathname.length > 1
    ) {
      return value;
    }
  }
  throw new Error('DATABASE_URL must be a PostgreSQL URL with a database name');
}

export function validateEnvironment(env: Record<string, unknown>) {
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  return {
    ...env,
    PORT: port,
    DATABASE_URL: validateDatabaseUrl(env.DATABASE_URL),
  };
}
