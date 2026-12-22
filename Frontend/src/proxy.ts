import { NextResponse, type NextRequest } from 'next/server';

const API = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';
const TENANT = process.env.NEXT_PUBLIC_TENANT_SLUG ?? 'astrodrivetalks';
const ACCESS = 'adt_access';
const REFRESH = 'adt_refresh';

function expiresWithin(token: string, seconds: number) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp * 1000 - Date.now() < seconds * 1000;
  } catch {
    return true;
  }
}

/**
 * Silent session renewal: when the short-lived access token is missing or about to expire and a refresh
 * token exists, rotate them before the page renders. This is only a convenience — every page still
 * authorizes on the server via the backend.
 */
export async function proxy(req: NextRequest) {
  const access = req.cookies.get(ACCESS)?.value;
  const refresh = req.cookies.get(REFRESH)?.value;
  if (!refresh || (access && !expiresWithin(access, 60))) return NextResponse.next();

  let tokens: { accessToken: string; refreshToken: string } | undefined;
  try {
    const r = await fetch(`${API}/auth/refresh`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-tenant': TENANT },
      body: JSON.stringify({ refreshToken: refresh }),
      cache: 'no-store',
    });
    if (r.ok) tokens = (await r.json()).data.tokens;
    else if (r.status === 401) {
      // Refresh token revoked or expired: sign out cleanly.
      const res = NextResponse.next();
      res.cookies.delete(ACCESS);
      res.cookies.delete(REFRESH);
      return res;
    }
  } catch {
    return NextResponse.next(); // API unreachable: let the page render its own error state
  }
  if (!tokens) return NextResponse.next();

  // Make the new token visible to this request's Server Components…
  req.cookies.set(ACCESS, tokens.accessToken);
  req.cookies.set(REFRESH, tokens.refreshToken);
  const headers = new Headers(req.headers);
  headers.set('cookie', req.cookies.toString());
  const res = NextResponse.next({ request: { headers } });

  // …and persist it in the browser.
  const base = { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/' };
  res.cookies.set(ACCESS, tokens.accessToken, { ...base, maxAge: 15 * 60 });
  res.cookies.set(REFRESH, tokens.refreshToken, { ...base, maxAge: 30 * 24 * 60 * 60 });
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp|ico)$).*)'],
};
