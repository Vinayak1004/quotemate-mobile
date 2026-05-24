import { execSync } from 'node:child_process';

// Test-only env. CI provides DATABASE_URL pointing at a disposable DB.
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET ||= 'a'.repeat(48);
process.env.JWT_REFRESH_SECRET ||= 'b'.repeat(48);
process.env.APP_URL ||= 'http://localhost:3000';
process.env.API_URL ||= 'http://localhost:4000';
process.env.S3_ENDPOINT ||= 'http://localhost:9000';
process.env.S3_REGION ||= 'us-east-1';
process.env.S3_BUCKET ||= 'test';
process.env.S3_ACCESS_KEY ||= 'test';
process.env.S3_SECRET_KEY ||= 'test';
process.env.SMTP_HOST ||= 'localhost';
process.env.SMTP_PORT ||= '1025';
process.env.EMAIL_FROM ||= 'test@local';
process.env.REDIS_URL ||= 'redis://localhost:6379/15';
process.env.DATABASE_URL ||=
  'postgresql://quotemate:quotemate@localhost:5432/quotemate_test?schema=public';

beforeAll(() => {
  // Bring schema up; reset between full suite runs.
  execSync('pnpm prisma migrate deploy', { stdio: 'inherit', cwd: __dirname + '/..' });
});
