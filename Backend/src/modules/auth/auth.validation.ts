import { z } from 'zod';

const e164 = z.string().regex(/^\+[1-9]\d{7,14}$/, 'Mobile must be in international format, e.g. +919876543210');
const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');
const platform = z.enum(['web', 'android', 'ios', 'admin', 'api']).default('web');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    email: z.email().toLowerCase().optional(),
    mobile: e164.optional(),
    password,
    language: z.string().min(2).max(8).optional(),
    platform,
  })
  .refine((v) => v.email || v.mobile, { message: 'Email or mobile is required', path: ['email'] });

export const loginSchema = z.object({
  identifier: z.string().trim().min(3), // email or E.164 mobile
  password: z.string().min(1),
  platform,
});

// Web clients send the refresh token as a cookie instead, so the body may be empty.
export const refreshSchema = z.object({ refreshToken: z.string().min(32).optional() });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

const optionalName = z.string().trim().min(2, 'Enter your name').max(100).optional();

export const emailOtpSendSchema = z.object({ email: z.email().toLowerCase() });
export const emailOtpVerifySchema = z.object({
  email: z.email().toLowerCase(),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  name: optionalName,
  platform,
});
export const phoneOtpSendSchema = z.object({ mobile: e164 });
export const phoneOtpVerifySchema = emailOtpVerifySchema.omit({ email: true }).extend({ mobile: e164 });
/** An authenticator code (6 digits) or a recovery code (XXXXX-XXXXX). */
export const mfaVerifySchema = z.object({
  challengeToken: z.string().min(32).max(200),
  code: z.string().transform((v) => v.replace(/\s/g, '')).pipe(z.string().regex(/^(\d{6}|[A-Za-z2-7]{5}-?[A-Za-z2-7]{5})$/, 'Enter the 6-digit code or a recovery code')),
  platform,
});
export const firebaseSignInSchema = z.object({ idToken: z.string().min(100).max(8192), name: optionalName, platform });
