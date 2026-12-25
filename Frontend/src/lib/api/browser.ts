'use client';

import { ApiError, type ApiFailure, type ApiSuccess } from './errors';

/**
 * Browser client: signed-in areas (login, account, wallet, booking, admin) call the API directly, so every
 * request shows in DevTools → Network. Auth is a JWT Bearer token (`Authorization: Bearer …`), the same as
 * the mobile app, so it works when the site and the API are on different domains.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
export const TENANT = process.env.NEXT_PUBLIC_TENANT_SLUG ?? 'astrodrivetalks';

// ---- data invalidation: mutations call invalidate() and every useApi() refetches ----------
let version = 0;
const listeners = new Set<() => void>();
export const getDataVersion = () => version;
export function subscribeData(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function invalidate() { version++; listeners.forEach((l) => l()); }

// ---- session events: the SessionProvider listens --------------------------------------
export const SESSION_EVENT = 'adt:session';
const emitSession = (detail: 'changed' | 'expired' | 'refresh') => window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail }));
export const sessionChanged = () => emitSession('changed');
/** Reloads the signed-in user's details in the background, e.g. after changing the photo. */
export const sessionRefresh = () => emitSession('refresh');

// ---- tokens: the 15-minute access token in memory, the refresh token in localStorage ----------
export interface Tokens { accessToken: string; refreshToken: string; expiresIn?: string }
const REFRESH_KEY = 'adt_refresh_token';
let accessToken: string | null = null;

const storedRefresh = () => { try { return localStorage.getItem(REFRESH_KEY); } catch { return null; } };
export function saveTokens(t: Tokens) {
  accessToken = t.accessToken;
  try { localStorage.setItem(REFRESH_KEY, t.refreshToken); } catch { /* private mode: session lasts until reload */ }
}
export function clearTokens() {
  accessToken = null;
  try { localStorage.removeItem(REFRESH_KEY); } catch { /* ignore */ }
}
export const getRefreshToken = storedRefresh;

let refreshing: Promise<boolean> | null = null;
/** Rotates the refresh token for a new access token. Shared by concurrent callers. */
function refreshSession(): Promise<boolean> {
  refreshing ??= (async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      const rt = storedRefresh();
      if (!rt) return false;
      const r = await fetch(`${API_URL}/auth/refresh`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-tenant': TENANT }, body: JSON.stringify({ refreshToken: rt }),
      }).catch(() => null);
      if (!r) return false;
      if (r.ok) { saveTokens(((await r.json()) as ApiSuccess<{ tokens: Tokens }>).data.tokens); return true; }
      // Another tab may have rotated the token meanwhile: retry once with the newer one before signing out.
      if (storedRefresh() !== rt) continue;
      if (r.status === 401) clearTokens();
      return false;
    }
    return false;
  })().finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  return refreshing;
}

const expiresSoon = (jwt: string) => {
  try { return (JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { exp: number }).exp * 1000 < Date.now() + 30_000; } catch { return true; }
};
/** An access token for connections outside apiFetch. `renew` replaces a token that the server refused. */
export async function getAccessToken(renew = false) {
  if ((renew || !accessToken || expiresSoon(accessToken)) && storedRefresh()) await refreshSession();
  return accessToken;
}

// Only data routes are retried after a refresh; /auth/me and /auth/logout are included so a page load or a
// sign-out after the 15-minute access token expiry still works.
const canRefresh = (path: string) => !path.startsWith('/auth/') || path === '/auth/me' || path === '/auth/logout';

export async function apiFetch<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  // After a page load only the refresh token is known: get an access token before the first call.
  if (!accessToken && !retried && canRefresh(path) && storedRefresh()) await refreshSession();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        'x-tenant': TENANT,
        // For the audit log: portal or mobile, and the page the request came from.
        'x-app-platform': 'web',
        'x-app-page': window.location.pathname,
        ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
        ...(init.body && !(init.body instanceof FormData) ? { 'content-type': 'application/json' } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(503, 'API_UNREACHABLE', `Could not reach the API at ${API_URL}. Is the backend running?`);
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;

  if (res.status === 401 && body && !body.success && canRefresh(path)) {
    if (body.error.code === 'TOKEN_EXPIRED' && !retried && (await refreshSession())) return apiFetch<T>(path, init, true);
    emitSession('expired');
  }
  if (!body) {
    if (res.status >= 500) throw new ApiError(503, 'API_ERROR', 'The server is having trouble right now. Please try again in a moment.');
    throw new ApiError(res.status, 'BAD_RESPONSE', 'Unexpected server response');
  }
  // Refused: the role may have changed since the page loaded, so reload what this user may see.
  if (res.status === 403 && !path.startsWith('/auth/')) emitSession('refresh');
  if (!body.success) throw new ApiError(res.status, body.error.code, body.error.message, body.error.details);
  return body.data;
}

export const toApiError = (e: unknown) =>
  e instanceof ApiError ? e : new ApiError(500, 'CLIENT_ERROR', e instanceof Error ? e.message : 'Something went wrong');
