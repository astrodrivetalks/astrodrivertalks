'use client';

// Sign-in handlers. They run in the browser and call the API directly (visible in DevTools → Network).
// The API returns JWT tokens; later calls send them as `Authorization: Bearer …`.
import { ApiError } from '@/lib/api/errors';
import { apiFetch, invalidate, saveTokens, sessionChanged, type Tokens } from '@/lib/api/browser';
import { homeFor, permissionsFromToken, safeNext, type UserType } from '@/lib/auth';
import { go } from '@/lib/nav';

export type LoginState = { error?: string; identifier?: string };

interface SignedIn { user: { userType: UserType }; tokens: Tokens; isNew?: boolean; recoveryCodes?: string[] }
interface MfaChallenge { status: 'verify' | 'setup'; challengeToken: string; secret?: string; otpauthUrl?: string }
/** Accounts with admin access get a challenge for their authenticator app instead of tokens. */
type SignInResponse = SignedIn | { mfa: MfaChallenge };

// ---- Second step (authenticator app) -----------------------------------------------
export type MfaRequest = MfaChallenge & { next: string };
let mfaHandler: ((r: MfaRequest) => void) | null = null;
/** Registered by <MfaGate>, which shows the step whichever sign-in option led to it. */
export const setMfaHandler = (h: typeof mfaHandler) => { mfaHandler = h; };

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

function signedIn(tokens: Tokens, destination: string) {
  saveTokens(tokens);
  sessionChanged();
  invalidate();
  go(destination);
}

const landing = (res: SignedIn, next: string) =>
  safeNext(next) || (res.isNew ? '/account/profiles/new?welcome=1' : homeFor({ userType: res.user.userType, permissions: permissionsFromToken(res.tokens.accessToken) }));

function finishSignIn(res: SignInResponse, next: string) {
  if ('mfa' in res) mfaHandler?.({ ...res.mfa, next });
  else signedIn(res.tokens, landing(res, next));
}

/** `finish` is returned with new recovery codes: call it once the user has saved them. */
export async function verifyMfaCode({ challengeToken, next }: MfaRequest, code: string): Promise<{ error?: string; expired?: boolean; recoveryCodes?: string[]; finish?: () => void }> {
  try {
    const res = await apiFetch<SignedIn>('/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ challengeToken, code, platform: 'web' }) });
    const finish = () => signedIn(res.tokens, landing(res, next));
    if (res.recoveryCodes) return { recoveryCodes: res.recoveryCodes, finish };
    finish();
    return {};
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message, expired: err.code === 'MFA_EXPIRED' };
    return { error: unreachable(err) };
  }
}

const unreachable = (err: unknown) => (err instanceof Error ? err.message : 'Could not reach the server. Please try again.');

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const identifier = normalizeIdentifier(String(formData.get('identifier') ?? ''));
  const password = String(formData.get('password') ?? '');
  const next = safeNext(String(formData.get('next') ?? ''));
  if (!identifier || !password) return { error: 'Enter your email or mobile and password.', identifier };

  try {
    const res = await apiFetch<SignInResponse>('/auth/login', { method: 'POST', body: JSON.stringify({ identifier, password, platform: 'web' }) });
    finishSignIn(res, next);
    return {};
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 429) return { error: 'Too many attempts. Please wait a few minutes.', identifier };
      if (err.status === 401 || err.status === 400) return { error: 'Incorrect email/mobile or password.', identifier };
      return { error: err.message, identifier };
    }
    return { error: unreachable(err), identifier };
  }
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
    const res = await apiFetch<SignedIn>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name: values.name, password, platform: 'web', ...(values.email ? { email: values.email } : {}), ...(values.mobile ? { mobile: values.mobile } : {}) }),
    });
    signedIn(res.tokens, next || '/account');
    return {};
  } catch (err) {
    if (err instanceof ApiError) {
      if (err.status === 409) return { error: 'An account with this email or mobile already exists. Try signing in.', values };
      const fe = Object.fromEntries(Object.entries(err.details ?? {}).map(([k, v]) => [k, v[0]]));
      return { error: Object.keys(fe).length ? undefined : err.message, fieldErrors: fe, values };
    }
    return { error: unreachable(err), values };
  }
}

// ---- OTP sign-in (email and phone codes from the backend, Google via Firebase) ----------

export type OtpResult = { error?: string; needName?: boolean; resendIn?: number; devCode?: string; sent?: boolean; usePassword?: boolean };

function otpError(err: unknown): OtpResult {
  if (err instanceof ApiError) {
    if (err.code === 'NAME_REQUIRED') return { needName: true };
    if (err.code === 'PASSWORD_REQUIRED') return { error: err.message, usePassword: true };
    const retry = (err.details as { retryAfter?: number } | undefined)?.retryAfter;
    if (err.status === 400 && err.code === 'BAD_REQUEST') return { error: Object.values(err.details ?? {})[0]?.[0] ?? err.message };
    return { error: err.message, ...(retry ? { resendIn: retry } : {}) };
  }
  return { error: unreachable(err) };
}

export type OtpMethod = 'phone' | 'email';
/** `destination` is an email address, or a mobile in E.164 format. */
const otpTarget = (method: OtpMethod, destination: string) => (method === 'phone' ? { mobile: destination } : { email: destination });

export async function sendCode(method: OtpMethod, destination: string): Promise<OtpResult> {
  try {
    const r = await apiFetch<{ resendInSeconds: number; devCode?: string }>(`/auth/otp/${method}/send`, { method: 'POST', body: JSON.stringify(otpTarget(method, destination)) });
    return { sent: true, resendIn: r.resendInSeconds, devCode: r.devCode };
  } catch (err) {
    return otpError(err);
  }
}

async function finishOtp(path: string, body: Record<string, unknown>, next: string): Promise<OtpResult> {
  try {
    const res = await apiFetch<SignInResponse>(path, { method: 'POST', body: JSON.stringify({ ...body, platform: 'web' }) });
    finishSignIn(res, next);
    return {};
  } catch (err) {
    return otpError(err);
  }
}

export async function verifyCode(method: OtpMethod, destination: string, code: string, name: string | undefined, next: string) {
  return finishOtp(`/auth/otp/${method}/verify`, { ...otpTarget(method, destination), code, ...(name ? { name } : {}) }, next);
}

/** Google, proven by a Firebase ID token. */
export async function firebaseSignIn(idToken: string, name: string | undefined, next: string) {
  return finishOtp('/auth/firebase', { idToken, ...(name ? { name } : {}) }, next);
}
