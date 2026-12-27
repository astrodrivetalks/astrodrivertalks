// Mirrors Backend/src/modules/roles/permission-catalog.ts. The API enforces every check; these only decide what to show.
import type { CurrentUser } from './auth';

export const ACTIONS = ['SHOW', 'READ', 'WRITE', 'DELETE'] as const;
export type Action = (typeof ACTIONS)[number];
export type RoleApp = 'admin' | 'app';

export interface PermissionModule { key: string; label: string; icon?: string; description?: string; group: string; actions: Action[]; /** Set on a tab: the key of its module. */ parent?: string }
export interface PermissionCatalog { app: RoleApp; actions: Action[]; groups: { name: string; modules: PermissionModule[] }[] }

/** Admin API segment → module key, e.g. promo-codes → PROMO_CODES. */
export const moduleKey = (api: string) => api.toUpperCase().replace(/-/g, '_');

export function can(user: CurrentUser | null | undefined, key: string, action: Action) {
  if (!user) return false;
  if (user.userType === 'super_admin') return true;
  return user.permissions.includes(`${key}.${action}`);
}

/** Whether this person sees accounts of a type: the tabs of User Management. A role without any tab codes has all of them. */
export const seesUserType = (user: CurrentUser | null | undefined, type: string) =>
  can(user, `USERS_${type.toUpperCase()}`, 'SHOW') || (can(user, 'USERS', 'SHOW') && !user!.permissions.some((p) => p.startsWith('USERS_')));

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

const tabsOf = (all: PermissionModule[], key: string) => all.filter((m) => m.parent === key);
const showCode = (m: PermissionModule) => `${m.key}.SHOW`;

/** A module that is on without any of its tabs has all of them (roles saved before tabs existed). */
export function withTabs(granted: Set<string>, all: PermissionModule[]): Set<string> {
  const next = new Set(granted);
  for (const m of all) {
    const tabs = tabsOf(all, m.key);
    if (granted.has(showCode(m)) && !tabs.some((t) => granted.has(showCode(t)))) tabs.forEach((t) => next.add(showCode(t)));
  }
  return next;
}

/** setPermission for a module with tabs: they turn on and off with it, a tab turns its module on, and the last one off turns it off. */
export function togglePermission(granted: Set<string>, all: PermissionModule[], m: PermissionModule, action: Action, on: boolean): Set<string> {
  let next = setPermission(granted, m, action, on);
  if (next.has(showCode(m))) next = withTabs(next, all);
  else tabsOf(all, m.key).forEach((t) => next.delete(showCode(t)));
  const parent = all.find((p) => p.key === m.parent);
  if (parent && on) next.add(showCode(parent));
  if (parent && !on && !tabsOf(all, parent.key).some((t) => next.has(showCode(t)))) next = setPermission(next, parent, 'SHOW', false);
  return next;
}
