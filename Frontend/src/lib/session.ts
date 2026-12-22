import 'server-only';
import { cookies } from 'next/headers';

export const ACCESS_COOKIE = 'adt_access';
export const REFRESH_COOKIE = 'adt_refresh';

const secure = process.env.NODE_ENV === 'production';

export async function setSessionCookies(accessToken: string, refreshToken: string) {
  const jar = await cookies();
  const base = { httpOnly: true, secure, sameSite: 'lax' as const, path: '/' };
  jar.set(ACCESS_COOKIE, accessToken, { ...base, maxAge: 15 * 60 });
  jar.set(REFRESH_COOKIE, refreshToken, { ...base, maxAge: 30 * 24 * 60 * 60 });
}

export async function clearSessionCookies() {
  const jar = await cookies();
  jar.delete(ACCESS_COOKIE);
  jar.delete(REFRESH_COOKIE);
}

export async function getAccessToken() {
  return (await cookies()).get(ACCESS_COOKIE)?.value;
}
