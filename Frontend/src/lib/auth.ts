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

export interface MeResponse {
  user: { _id: string; name: string; email?: string; userCode: string; userType: UserType };
  roles: string[];
  permissions: string[];
}

export const ADMIN_TYPES: UserType[] = ['super_admin', 'tenant_admin', 'tenant_staff'];
export const homeFor = (t: UserType) => (ADMIN_TYPES.includes(t) ? '/admin' : '/account');
export const safeNext = (next: string | null | undefined) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '');

export const toCurrentUser = (me: MeResponse): CurrentUser => ({
  id: me.user._id, name: me.user.name, email: me.user.email, userCode: me.user.userCode, userType: me.user.userType,
  roles: me.roles, permissions: me.permissions,
});
