import type { Types } from 'mongoose';
import { TenantModel } from '../tenants/tenant.model.js';
import { UserModel } from '../users/user.model.js';
import { ALL_CODES, MAIN_ROLES } from './permission-catalog.js';
import { RoleModel } from './role.model.js';

/** For staff accounts without another role. Starts without any access, until a Super Admin gives it permissions. */
export const TENANT_STAFF_ROLE = { name: 'Tenant Staff', app: 'admin' as const, description: 'For staff accounts that have no other role.', permissionCodes: [] as string[] };

/** The built-in role of an account type. Super Admin belongs to no business; the others are per business. */
export const mainRoleId = async (tenantId: Types.ObjectId, userType: string) => (
  await RoleModel.findOne({ code: MAIN_ROLES[userType], isSystem: true, tenantId: userType === 'super_admin' ? null : tenantId }, { _id: 1 }).lean())?._id;

/** Creates the built-in roles that are missing and gives staff and Super Admins without any role theirs. Runs on startup; safe to repeat. */
export async function syncMainRoles() {
  await RoleModel.updateOne(
    { tenantId: null, code: 'SUPER_ADMIN' },
    { $set: { app: 'admin', permissionCodes: ALL_CODES }, $setOnInsert: { name: 'Super Administrator', scope: 'platform', isSystem: true } }, { upsert: true, timestamps: false },
  );
  for (const { _id: tenantId } of await TenantModel.find({}, { _id: 1 }).lean()) {
    await RoleModel.updateOne({ tenantId, code: 'TENANT_STAFF' }, { $setOnInsert: { ...TENANT_STAFF_ROLE, scope: 'tenant', isSystem: true } }, { upsert: true });
    // Only these two: their role adds no access. Accounts with a role keep just that one.
    for (const userType of ['tenant_staff', 'super_admin'] as const) {
      const role = await mainRoleId(tenantId, userType);
      if (role) await UserModel.updateMany({ tenantId, userType, roleIds: { $size: 0 } }, { $set: { roleIds: [role] } }, { timestamps: false });
    }
  }
}
