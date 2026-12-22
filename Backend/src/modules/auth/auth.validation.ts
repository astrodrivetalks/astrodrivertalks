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

export const refreshSchema = z.object({ refreshToken: z.string().min(32) });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
