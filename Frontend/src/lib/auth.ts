import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { api, ApiError } from './api/client';
import { getAccessToken } from './session';

export type UserType = 'customer' | 'astrologer' | 'tenant_staff' | 'tenant_admin' | 'super_admin';

export interface CurrentUser {
  id: string;
  name: string;
  email?: string;
  userCode: string;
  userType: UserType;
  roles: string[];
  permissions: string[];
}

interface MeResponse {
  user: { _id: string; name: string; email?: string; userCode: string; userType: UserType };
  roles: string[];
  permissions: string[];
}

export const ADMIN_TYPES: UserType[] = ['super_admin', 'tenant_admin', 'tenant_staff'];
export const homeFor = (t: UserType) => (ADMIN_TYPES.includes(t) ? '/admin' : '/account');

/** Data Access Layer: the single place that reads the session. Deduplicated per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const token = await getAccessToken();
  if (!token) return null;
  try {
    const me = await api<MeResponse>('/auth/me', { token, cache: 'no-store' });
    return {
      id: me.user._id,
      name: me.user.name,
      email: me.user.email,
      userCode: me.user.userCode,
      userType: me.user.userType,
      roles: me.roles,
      permissions: me.permissions,
    };
  } catch (err) {
    if (err instanceof ApiError && (err.status === 401 || err.status === 403)) return null;
    throw err;
  }
});

/** Redirects to /login when signed out, or to the user's own area when the role doesn't match. */
export async function requireUser(allowed?: UserType[], next = '/') {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (allowed && !allowed.includes(user.userType)) redirect(homeFor(user.userType));
  return user;
}
