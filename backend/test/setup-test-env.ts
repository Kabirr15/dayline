import 'dotenv/config';
import { validateDatabaseUrl } from '../src/environment';

const url = validateDatabaseUrl(process.env.TEST_DATABASE_URL);
if (!/^\/[a-zA-Z0-9_]+_test$/.test(new URL(url).pathname)) {
  throw new Error(
    'TEST_DATABASE_URL must point to a dedicated database ending in _test',
  );
}
process.env.DATABASE_URL = url;
process.env.JWT_SECRET = 'isolated-jest-test-secret-not-used-by-the-server';
