import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  // Path prefix for API routes. Empty (default) serves them at the root, e.g. /auth/login. Set /api/v1 to version them.
  API_PREFIX: z.string().default('').transform((v) => v.trim().replace(/\/+$/, '')),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  MONGODB_DB_NAME: z.string().min(1).default('astrodrivetalks'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(30),
  DEFAULT_TENANT_SLUG: z.string().min(1).default('astrodrivetalks'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((v) => v.split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean)), // origins never end in /

  // Web sign-in cookies (the browser calls the API directly). COOKIE_DOMAIN shares them with the frontend
  // host, e.g. .astrodrivetalks.com when the site is astrodrivetalks.com and the API api.astrodrivetalks.com.
  COOKIE_DOMAIN: z.string().trim().optional().transform((v) => v || undefined),
  // lax works when site and API share a registrable domain. none is needed across sites (requires HTTPS).
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  // Firebase Admin (verifies phone OTP and Google sign-ins). Service-account values from Firebase console.
  /** Path of the service-account key file. Without it, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are used. */
  GOOGLE_APPLICATION_CREDENTIALS: z.string().trim().optional().transform((v) => v || undefined),
  FIREBASE_PROJECT_ID: z.string().optional(),
  FIREBASE_CLIENT_EMAIL: z.string().optional(),
  FIREBASE_PRIVATE_KEY: z.string().optional().transform((v) => v?.trim().replace(/^(["'])([\s\S]*)\1$/, '$2').replace(/\\n/g, '\n')), // hosts keep quotes that were pasted with the key

  // Email delivery: SMTP when SMTP_URL is set, otherwise SendGrid. SMTP_URL e.g. smtps://user:pass@smtp.example.com:465
  SENDGRID_API_KEY: z.string().trim().optional().transform((v) => v || undefined),
  SMTP_URL: z.string().optional(),
  MAIL_FROM: z.string().default('Astro Drive Talks <no-reply@astrodrivetalks.com>'),
  OTP_HASH_SECRET: z.string().min(32).optional(),
  /**
   * Google Authenticator step for every account with admin access (Super Admin, tenant admin, staff).
   * false (default, also when missing or blank): the password is enough. true: they need a code too, and sessions started without one must sign in again.
   */
  GAUTHENTICATOR: z.string().default('').transform((v) => v.trim().toLowerCase() || 'false').pipe(z.enum(['true', 'false'])).transform((v) => v === 'true'),
  /** Encrypts authenticator secrets. Falls back to JWT_ACCESS_SECRET; changing whichever is used stops existing authenticators working. */
  MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  // Audio and video calls (LiveKit Cloud or self-hosted). Chat works without these.
  LIVEKIT_URL: z.string().trim().optional().transform((v) => v || undefined).pipe(z.string().regex(/^wss?:\/\//, 'Must start with wss://').optional()),
  LIVEKIT_API_KEY: z.string().trim().optional().transform((v) => v || undefined),
  LIVEKIT_API_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  // Payments. Admin → Payment providers sets which provider is used, and whether it uses the test (sandbox) or live (production) keys.
  RAZORPAY_TEST_KEY_ID: z.string().trim().optional().transform((v) => v || undefined),
  RAZORPAY_TEST_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  RAZORPAY_LIVE_KEY_ID: z.string().trim().optional().transform((v) => v || undefined),
  RAZORPAY_LIVE_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  /** Used for the environment whose own keys are missing, if they are of that kind. */
  RAZORPAY_KEY_ID: z.string().trim().optional().transform((v) => v || undefined),
  RAZORPAY_KEY_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  STRIPE_TEST_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  STRIPE_LIVE_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  STRIPE_SECRET_KEY: z.string().trim().optional().transform((v) => v || undefined),
  /** Shown by Stripe after adding the webhook. */
  STRIPE_WEBHOOK_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  /** Chosen by you when adding the webhook in the Razorpay dashboard. */
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().transform((v) => v || undefined),
  /** Claude API key for AstroBot, the AI astrologer. Without it AstroBot can't be booked. */
  ANTHROPIC_API_KEY: z.string().trim().optional().transform((v) => v || undefined),
  // File uploads (Supabase Storage). The URL may come from the name Supabase's own setup page uses.
  SUPABASE_URL: z.string().trim().optional().transform((v) => (v || process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || '').replace(/\/+$/, '') || undefined),
  /** The secret key (sb_secret_… or the old service_role key). It has full access to the project: never send it to a client. */
  SUPABASE_SECRET_KEY: z.string().trim().optional().transform((v) => v || undefined),
  /** Has the folders Astrologers, Customers and Organization. Keep it private: files are opened through the API. */
  SUPABASE_BUCKET: z.string().trim().optional().transform((v) => v || 'astrodrivetalksbucket'),
  OTP_TTL_MINUTES: z.coerce.number().int().min(2).max(30).default(5),
  /** Development only: return email OTP codes in the API response so they can be tested without email delivery. */
  OTP_DEV_ECHO: z.enum(['true', 'false']).default('false').transform((v) => v === 'true'),
}).transform((e) => {
  // Never show OTP codes in production. A leftover OTP_DEV_ECHO=true is switched off (with a warning)
  // instead of stopping the server.
  if (e.NODE_ENV === 'production' && e.OTP_DEV_ECHO) {
    console.warn('OTP_DEV_ECHO=true is ignored in production. Remove it from the environment.');
    return { ...e, OTP_DEV_ECHO: false };
  }
  return e;
});

const parsed = schema.safeParse(process.env);
export class EnvConfigError extends Error {
  constructor(public readonly fields: string[]) {
    super(`Invalid or missing environment variables: ${fields.join(', ')}`);
  }
}

if (!parsed.success) {
  const fields = z.flattenError(parsed.error).fieldErrors as Record<string, string[]>;
  console.error('Invalid environment configuration:', fields);
  // Throw rather than exit, so serverless hosts can report which settings are missing.
  throw new EnvConfigError(Object.keys(fields));
}

export const env = parsed.data!;
export const isProduction = env.NODE_ENV === 'production';
