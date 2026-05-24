import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(4000),
  APP_URL: z.string().url(),
  API_URL: z.string().url(),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),

  DATABASE_URL: z.string().url(),
  SHADOW_DATABASE_URL: z.string().url().optional(),
  REDIS_URL: z.string().url(),

  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('30d'),

  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string(),
  S3_BUCKET: z.string(),
  S3_ACCESS_KEY: z.string(),
  S3_SECRET_KEY: z.string(),
  S3_FORCE_PATH_STYLE: z.coerce.boolean().default(true),

  SMTP_HOST: z.string(),
  SMTP_PORT: z.coerce.number(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default('gpt-4o-mini'),

  PDF_WORKER_URL: z.string().url().optional(),
});

export type Env = z.infer<typeof envSchema>;

export const validateEnv = (raw: Record<string, unknown>): Env => {
  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    console.error('Invalid environment:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment configuration');
  }
  return parsed.data;
};

@Injectable()
export class AppConfig {
  constructor(private readonly cfg: ConfigService<Env, true>) {}

  get nodeEnv() { return this.cfg.get('NODE_ENV', { infer: true }); }
  get isProd()  { return this.nodeEnv === 'production'; }
  get port()    { return this.cfg.get('PORT', { infer: true }); }
  get appUrl()  { return this.cfg.get('APP_URL', { infer: true }); }
  get apiUrl()  { return this.cfg.get('API_URL', { infer: true }); }
  get corsOrigins(): string[] {
    return this.cfg.get('CORS_ORIGINS', { infer: true }).split(',').map((s) => s.trim());
  }

  get databaseUrl() { return this.cfg.get('DATABASE_URL', { infer: true }); }
  get redisUrl()    { return this.cfg.get('REDIS_URL', { infer: true }); }

  get jwt() {
    return {
      accessSecret:  this.cfg.get('JWT_ACCESS_SECRET',  { infer: true }),
      refreshSecret: this.cfg.get('JWT_REFRESH_SECRET', { infer: true }),
      accessTtl:     this.cfg.get('JWT_ACCESS_TTL',     { infer: true }),
      refreshTtl:    this.cfg.get('JWT_REFRESH_TTL',    { infer: true }),
    };
  }

  get s3() {
    return {
      endpoint:       this.cfg.get('S3_ENDPOINT',       { infer: true }),
      region:         this.cfg.get('S3_REGION',         { infer: true }),
      bucket:         this.cfg.get('S3_BUCKET',         { infer: true }),
      accessKey:      this.cfg.get('S3_ACCESS_KEY',     { infer: true }),
      secretKey:      this.cfg.get('S3_SECRET_KEY',     { infer: true }),
      forcePathStyle: this.cfg.get('S3_FORCE_PATH_STYLE', { infer: true }),
    };
  }

  get smtp() {
    return {
      host: this.cfg.get('SMTP_HOST', { infer: true }),
      port: this.cfg.get('SMTP_PORT', { infer: true }),
      user: this.cfg.get('SMTP_USER', { infer: true }),
      pass: this.cfg.get('SMTP_PASS', { infer: true }),
      from: this.cfg.get('EMAIL_FROM', { infer: true }),
    };
  }

  get stripe() {
    return {
      secretKey:     this.cfg.get('STRIPE_SECRET_KEY', { infer: true }),
      webhookSecret: this.cfg.get('STRIPE_WEBHOOK_SECRET', { infer: true }),
    };
  }

  get openai() {
    return {
      apiKey: this.cfg.get('OPENAI_API_KEY', { infer: true }),
      model:  this.cfg.get('OPENAI_MODEL',  { infer: true }),
    };
  }

  get pdfWorkerUrl() { return this.cfg.get('PDF_WORKER_URL', { infer: true }); }
}
