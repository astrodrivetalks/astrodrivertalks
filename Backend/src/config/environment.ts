import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().default('/api/v1'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().min(1).default('astrodrivetalks'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  DEFAULT_TENANT_SLUG: z.string().min(1).default('astrodrivetalks'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),

  // Firebase Admin (verifies phone OTP sign-ins). Service-account values from Firebase console.
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional().transform((v) => v?.replace(/\\n/g, '\n')),

  // Email OTP delivery. SMTP_URL e.g. smtps://user:pass@smtp.example.com:465
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('Astro Drive Talks <no-reply@astrodrivetalks.com>'),
  OTP_HASH_SECRET: z.string().min(32).optional(),
  OTP_TTL_MINUTES: z.coerce.number().int().min(2).max(30).default(10),
  /** Development only: return email OTP codes in the API response so they can be tested without SMTP. */
  OTP_DEV_ECHO: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
}).refine((e) => !(e.NODE_ENV === 'production' && e.OTP_DEV_ECHO), { message: 'OTP_DEV_ECHO must be false in production', path: ['OTP_DEV_ECHO'] });

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', z.flattenError(parsed.error).fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProduction = env.NODE_ENV === 'production';
