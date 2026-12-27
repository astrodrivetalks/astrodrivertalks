import type { Request } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/errors/AppError.js';
import { code } from '../../shared/utils/zod.js';
import { UserModel } from '../users/user.model.js';
import { RoleModel } from './role.model.js';
import { ADMIN_ROLE_CODES, adminTabsOf, missingPermissions, normalizePermissions, ROLE_APPS, seesAdmins, withTabs, type RoleApp } from './permission-catalog.js';

const s = z.string().trim();
const permissionCodes = z.array(s.max(64)).max(500);

export const roleCreateSchema = z.object({
  code, name: s.min(2).max(80), description: s.max(300).optional(), app: z.enum(ROLE_APPS).optional(), permissionCodes: permissionCodes.optional(),
});
// Code and app are fixed once a role exists: users and tokens refer to them.
export const roleUpdateSchema = z.object({ name: s.min(2).max(80).optional(), description: s.max(300).optional(), permissionCodes: permissionCodes.optional() });

const isSuper = (req: Request) => req.auth!.userType === 'super_admin';

/** Staff don't see the admin roles. */
export const visibleRoles = (req: Request): Record<string, unknown> => (seesAdmins(req.auth!.userType) ? {} : { code: { $nin: ADMIN_ROLE_CODES } });

/** A non-Super-Admin can only grant permissions they hold themselves, so nobody can raise their own access. */
function assertCanGrant(req: Request, next: string[], prev: string[] = []) {
  if (isSuper(req)) return;
  const extra = missingPermissions([...req.auth!.permissions, ...withTabs(prev)], next);
  if (extra.length) throw AppError.forbidden(`You can only grant permissions you have yourself. Not allowed: ${extra.slice(0, 5).join(', ')}${extra.length > 5 ? ' …' : ''}`);
}

export function beforeCreateRole(data: Record<string, unknown>, req: Request) {
  const app = (data.app as RoleApp | undefined) ?? 'admin';
  const perms = normalizePermissions((data.permissionCodes as string[] | undefined) ?? [], app);
  assertCanGrant(req, perms);
  return { ...data, app, permissionCodes: perms, scope: 'tenant', isSystem: false };
}

export async function beforeUpdateRole(data: Record<string, unknown>, req: Request) {
  const role = await RoleModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id, ...visibleRoles(req) }, { isSystem: 1, app: 1, permissionCodes: 1 }).lean();
  if (!role) throw AppError.notFound('Role not found');
  if (role.isSystem && !isSuper(req)) throw AppError.forbidden('Built-in roles can only be changed by a Super Admin. Duplicate it as a custom role instead.');
  if (!data.permissionCodes) return data;
  const kept = seesAdmins(req.auth!.userType) ? [] : adminTabsOf(role.permissionCodes); // not on their screen, so not theirs to remove
  const perms = normalizePermissions([...(data.permissionCodes as string[]), ...kept], (role.app as RoleApp) ?? 'admin');
  assertCanGrant(req, perms, role.permissionCodes);
  return { ...data, permissionCodes: perms };
}

export async function beforeDeleteRole(id: string, req: Request) {
  const role = await RoleModel.findOne({ _id: id, tenantId: req.tenant!.id }, { isSystem: 1, name: 1 }).lean();
  if (!role) throw AppError.notFound('Role not found');
  if (role.isSystem) throw AppError.forbidden('Built-in roles cannot be deleted');
  const inUse = await UserModel.countDocuments({ tenantId: req.tenant!.id, roleIds: role._id });
  if (inUse) throw AppError.conflict(`${role.name} is assigned to ${inUse} user${inUse === 1 ? '' : 's'}. Remove it from them first.`);
}
