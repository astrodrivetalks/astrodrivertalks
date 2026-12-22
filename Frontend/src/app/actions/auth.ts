'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { api, ApiError } from '@/lib/api/client';
import { clearSessionCookies, getAccessToken, setSessionCookies } from '@/lib/session';
import { homeFor, type UserType } from '@/lib/auth';

export type LoginState = { error?: string; identifier?: string };

interface LoginResponse {
  user: { userType: UserType };
  tokens: { accessToken: string; refreshToken: string };
}

const safeNext = (next: string) => (next.startsWith('/') && !next.startsWith('//') ? next : '');

/** Emails pass through; mobiles become E.164 (a bare 10-digit number is taken as Indian, +91). */
function normalizeIdentifier(raw: string): string {
  const v = raw.trim();
  if (v.includes('@')) return v.toLowerCase();
  const digits = v.replace(/[\s().-]/g, '');
  if (/^\+\d{8,15}$/.test(digits)) return digits;
  if (/^0?[6-9]\d{9}$/.test(digits)) return `+91${digits.slice(-10)}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  return v;
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const identifier = normalizeIdentifier(String(formData.get('identifier') ?? ''));
  const password = String(formData.get('password') ?? '');
  const next = safeNext(String(formData.get('next') ?? ''));

  if (!identifier || !password) return { error: 'Enter your email or mobile and password.', identifier };

  let destination: string;
  try {
    const res = await api<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password, platform: 'web' }),
      cache: 'no-store',
    });
    await setSessionCookies(res.tokens.accessToken, res.tokens.refreshToken);
    destination = next || homeFor(res.user.userType);
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 429) return { error: 'Too many attempts. Please wait a few minutes.', identifier };
      if (err.status === 401 || err.status === 400) return { error: 'Incorrect email/mobile or password.', identifier };
      return { error: err.message, identifier };
    }
    return { error: 'Could not reach the server. Please try again.', identifier };
  }
  redirect(destination); // outside try: redirect() works by throwing
}

export async function logout() {
  const token = await getAccessToken();
  if (token) {
    await api('/auth/logout', { method: 'POST', token, cache: 'no-store' }).catch(() => undefined);
  }
  await clearSessionCookies();
  redirect('/login');
}

export type RegisterState = { error?: string; fieldErrors?: Record<string, string>; values?: Record<string, string> };

export async function register(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const values = {
    name: String(formData.get('name') ?? '').trim(),
    email: String(formData.get('email') ?? '').trim(),
    mobile: String(formData.get('mobile') ?? '').replace(/[\s-]/g, ''),
  };
  const password = String(formData.get('password') ?? '');
  const next = safeNext(String(formData.get('next') ?? ''));
  const fieldErrors: Record<string, string> = {};
  if (values.name.length < 2) fieldErrors.name = 'Enter your name.';
  if (!values.email && !values.mobile) fieldErrors.email = 'Enter an email or a mobile number.';
  if (values.mobile && !/^\+[1-9]\d{7,14}$/.test(values.mobile)) fieldErrors.mobile = 'Use international format, e.g. +919876543210.';
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) fieldErrors.password = 'At least 8 characters with a letter and a number.';
  if (Object.keys(fieldErrors).length) return { fieldErrors, values };

  try {
    const res = await api<LoginResponse>('/auth/register', {
      method: 'POST',
      cache: 'no-store',
      body: JSON.stringify({ name: values.name, password, platform: 'web', ...(values.email ? { email: values.email } : {}), ...(values.mobile ? { mobile: values.mobile } : {}) }),
    });
    await setSessionCookies(res.tokens.accessToken, res.tokens.refreshToken);
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 409) return { error: 'An account with this email or mobile already exists. Try signing in.', values };
      const fe = Object.fromEntries(Object.entries(err.details ?? {}).map(([k, v]) => [k, v[0]]));
      return { error: Object.keys(fe).length ? undefined : err.message, fieldErrors: fe, values };
    }
    return { error: 'Could not reach the server. Please try again.', values };
  }
  redirect(next || '/account');
}

// ---- OTP sign-in (email codes from the backend, phone codes via Firebase) ----------

/** Passes the visitor's IP to the API so its per-IP rate limits apply to the visitor, not to this server. */
async function clientIpHeaders(): Promise<Record<string, string>> {
  const h = await headers();
  const ip = h.get('x-forwarded-for')?.split(',')[0].trim() || h.get('x-real-ip') || '';
  return ip ? { 'x-forwarded-for': ip } : {};
}

export type OtpResult = { error?: string; needName?: boolean; resendIn?: number; devCode?: string; sent?: boolean };

function otpError(err: unknown): OtpResult {
  if (err instanceof ApiError) {
    if (err.code === 'NAME_REQUIRED') return { needName: true };
    const retry = (err.details as { retryAfter?: number } | undefined)?.retryAfter;
    if (err.status === 400 && err.code === 'BAD_REQUEST') return { error: Object.values(err.details ?? {})[0]?.[0] ?? err.message };
    return { error: err.message, ...(retry ? { resendIn: retry } : {}) };
  }
  return { error: 'Could not reach the server. Please try again.' };
}

export async function sendEmailCode(email: string): Promise<OtpResult> {
  try {
    const r = await api<{ resendInSeconds: number; devCode?: string }>('/auth/otp/email/send', {
      method: 'POST', cache: 'no-store', headers: await clientIpHeaders(), body: JSON.stringify({ email }),
    });
    return { sent: true, resendIn: r.resendInSeconds, devCode: r.devCode };
  } catch (err) {
    return otpError(err);
  }
}

async function finishOtp(path: string, body: Record<string, unknown>, next: string): Promise<OtpResult> {
  let destination: string;
  try {
    const res = await api<LoginResponse & { isNew: boolean }>(path, {
      method: 'POST', cache: 'no-store', headers: await clientIpHeaders(), body: JSON.stringify({ ...body, platform: 'web' }),
    });
    await setSessionCookies(res.tokens.accessToken, res.tokens.refreshToken);
    destination = safeNext(next) || (res.isNew ? '/account/profiles/new?welcome=1' : homeFor(res.user.userType));
  } catch (err) {
    return otpError(err);
  }
  redirect(destination);
}

export async function verifyEmailCode(email: string, code: string, name: string | undefined, next: string) {
  return finishOtp('/auth/otp/email/verify', { email, code, ...(name ? { name } : {}) }, next);
}

export async function phoneSignIn(idToken: string, name: string | undefined, next: string) {
  return finishOtp('/auth/firebase', { idToken, ...(name ? { name } : {}) }, next);
}
