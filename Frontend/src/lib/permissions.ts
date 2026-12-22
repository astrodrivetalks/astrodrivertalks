// Mirrors Backend/src/modules/roles/permission-catalog.ts. The API enforces every check; these only decide what to show.
import type { CurrentUser } from './auth';

export const ACTIONS = ['SHOW', 'READ', 'WRITE', 'DELETE'] as const;
export type Action = (typeof ACTIONS)[number];
export type RoleApp = 'admin' | 'app';

export interface PermissionModule { key: string; label: string; icon?: string; description?: string; group: string; actions: Action[] }
export interface PermissionCatalog { app: RoleApp; actions: Action[]; groups: { name: string; modules: PermissionModule[] }[] }

/** Admin API segment → module key, e.g. promo-codes → PROMO_CODES. */
export const moduleKey = (api: string) => api.toUpperCase().replace(/-/g, '_');

export function can(user: CurrentUser | null | undefined, key: string, action: Action) {
  if (!user) return false;
  if (user.userType === 'super_admin') return true;
  return user.permissions.includes(`${key}.${action}`);
}

/** Applies the same rules as the API: READ/WRITE/DELETE need SHOW; WRITE and DELETE turn READ on. */
export function setPermission(granted: Set<string>, m: PermissionModule, action: Action, on: boolean): Set<string> {
  const next = new Set(granted);
  const code = (a: Action) => `${m.key}.${a}`;
  const has = (a: Action) => m.actions.includes(a);
  if (on) {
    next.add(code(action));
    if (action !== 'SHOW') next.add(code('SHOW'));
    if ((action === 'WRITE' || action === 'DELETE') && has('READ')) next.add(code('READ'));
  } else {
    next.delete(code(action));
    if (action === 'SHOW') for (const a of ACTIONS) next.delete(code(a));
    if (action === 'READ') { next.delete(code('WRITE')); next.delete(code('DELETE')); }
  }
  return next;
}
