'use client';

import { ApiError, type ApiFailure, type ApiSuccess } from './errors';

/**
 * Browser client: signed-in areas (login, account, wallet, booking, admin) call the API directly, so every
 * request shows in DevTools → Network. The session lives in httpOnly cookies set by the API
 * (`credentials: 'include'`); `x-client: web` asks for cookies and satisfies the API's CSRF check.
 */
export const API_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000').replace(/\/+$/, '');
const TENANT = process.env.NEXT_PUBLIC_TENANT_SLUG ?? 'astrodrivetalks';

// ---- data invalidation: mutations call invalidate() and every useApi() refetches ----------
let version = 0;
const listeners = new Set<() => void>();
export const getDataVersion = () => version;
export function subscribeData(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function invalidate() { version++; listeners.forEach((l) => l()); }

// ---- session events: the SessionProvider listens --------------------------------------
export const SESSION_EVENT = 'adt:session';
const emitSession = (detail: 'changed' | 'expired') => window.dispatchEvent(new CustomEvent(SESSION_EVENT, { detail }));
export const sessionChanged = () => emitSession('changed');

let refreshing: Promise<boolean> | null = null;
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_URL}/auth/refresh`, {
    method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-tenant': TENANT, 'x-client': 'web' }, body: '{}',
  }).then((r) => r.ok, () => false).finally(() => { setTimeout(() => { refreshing = null; }, 0); });
  return refreshing;
}

// Only data routes are retried after a refresh; /auth/me is included so a page load after the
// 15-minute access token expiry still finds the session.
const canRefresh = (path: string) => !path.startsWith('/auth/') || path === '/auth/me';

export async function apiFetch<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: 'include',
      cache: 'no-store',
      headers: { 'x-tenant': TENANT, 'x-client': 'web', ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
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
  if (!body.success) throw new ApiError(res.status, body.error.code, body.error.message, body.error.details);
  return body.data;
}

export const toApiError = (e: unknown) =>
  e instanceof ApiError ? e : new ApiError(500, 'CLIENT_ERROR', e instanceof Error ? e.message : 'Something went wrong');
