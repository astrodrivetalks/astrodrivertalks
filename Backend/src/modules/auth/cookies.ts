import type { CookieOptions, Request, Response } from 'express';
import { env, isProduction } from '../../config/environment.js';
import { AppError } from '../../shared/errors/AppError.js';
import { verifyAccessToken } from './token.service.js';

/**
 * Web sessions: the browser calls the API directly with `credentials: 'include'` and the header
 * `x-client: web`. Tokens then travel only as httpOnly cookies, never in a response body that
 * page scripts could read. Mobile and other clients keep using Bearer tokens from the body.
 */
export const ACCESS_COOKIE = 'adt_access';
export const REFRESH_COOKIE = 'adt_refresh';

export const isWebClient = (req: Request) => req.header('x-client') === 'web';

export function readCookie(req: Request, name: string): string | undefined {
  const raw = req.headers.cookie;
  if (!raw) return undefined;
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) {
      try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return undefined; }
    }
  }
  return undefined;
}

const base = (): CookieOptions => ({
  httpOnly: true,
  secure: isProduction || env.COOKIE_SAMESITE === 'none',
  sameSite: env.COOKIE_SAMESITE,
  domain: env.COOKIE_DOMAIN,
  path: '/',
});

interface Tokens { accessToken: string; refreshToken: string; expiresIn: string }

export function setSessionCookies(res: Response, tokens: Tokens) {
  // Both live as long as the session; an expired access JWT is answered with 401 and the client refreshes.
  const maxAge = env.REFRESH_TOKEN_TTL_DAYS * 86_400_000;
  res.cookie(ACCESS_COOKIE, tokens.accessToken, { ...base(), maxAge });
  res.cookie(REFRESH_COOKIE, tokens.refreshToken, { ...base(), maxAge });
}

export function clearSessionCookies(res: Response) {
  res.clearCookie(ACCESS_COOKIE, base());
  res.clearCookie(REFRESH_COOKIE, base());
}

/** Sends a sign-in result: web clients get cookies and a body without tokens; others get the tokens. */
export function sendSession<T extends { tokens: Tokens }>(req: Request, res: Response, status: number, data: T) {
  const auth = verifyAccessToken(data.tokens.accessToken);
  req.audit = { ...req.audit, label: undefined, auth, resourceId: auth.userId };
  if (!isWebClient(req)) return res.status(status).json({ success: true, data });
  setSessionCookies(res, data.tokens);
  const { tokens, ...rest } = data;
  return res.status(status).json({ success: true, data: { ...rest, session: { expiresIn: tokens.expiresIn } } });
}

/** Sends the session, or the second step (`{ mfa }`, no tokens) that has to be passed first. */
export function sendSignIn(req: Request, res: Response, result: { tokens: Tokens } | { mfa: unknown }) {
  if ('mfa' in result) return res.json({ success: true, data: result });
  return sendSession(req, res, 200, result);
}

/**
 * CSRF guard for cookie-authenticated requests: they must carry `x-client: web`. A custom header can't be
 * sent cross-origin without a CORS preflight, which only CORS_ORIGINS pass.
 */
export function assertWebHeader(req: Request) {
  if (!isWebClient(req)) throw AppError.forbidden('Cookie sessions require the x-client: web header');
}
