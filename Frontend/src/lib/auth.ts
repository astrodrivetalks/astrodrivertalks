export type UserType = 'customer' | 'astrologer' | 'tenant_staff' | 'tenant_admin' | 'super_admin';

export interface CurrentUser {
  id: string;
  name: string;
  email?: string;
  photoUrl?: string;
  userCode: string;
  userType: UserType;
  roles: string[];
  permissions: string[];
}

export interface MeResponse {
  user: { _id: string; name: string; email?: string; photoUrl?: string; userCode: string; userType: UserType };
  roles: string[];
  permissions: string[];
}

export const ADMIN_TYPES: UserType[] = ['super_admin', 'tenant_admin', 'tenant_staff'];
/** Admin panel access: an admin account type, or any account holding an admin-panel role (a non-APP_ permission). */
export const hasAdminAccess = (u: { userType: UserType; permissions?: string[] }) =>
  ADMIN_TYPES.includes(u.userType) || !!u.permissions?.some((p) => !p.startsWith('APP_'));
export const homeFor = (u: { userType: UserType; permissions?: string[] }) => (hasAdminAccess(u) ? '/admin' : '/account');

/** Permissions carried in an access token (the API checks the signature; this only picks the landing page). */
export function permissionsFromToken(accessToken: string): string[] {
  try {
    const b64 = accessToken.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/');
    return (JSON.parse(atob(b64)) as { permissions?: string[] }).permissions ?? [];
  } catch { return []; }
}
export const safeNext = (next: string | null | undefined) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '');

export const toCurrentUser = (me: MeResponse): CurrentUser => ({
  id: me.user._id, name: me.user.name, email: me.user.email, photoUrl: me.user.photoUrl, userCode: me.user.userCode, userType: me.user.userType,
  roles: me.roles, permissions: me.permissions,
});
