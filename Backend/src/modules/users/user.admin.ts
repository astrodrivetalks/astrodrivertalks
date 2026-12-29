import argon2 from 'argon2';
import type { Request } from 'express';
import type { Types } from 'mongoose';
import { AppError } from '../../shared/errors/AppError.js';
import { clearAccessCache } from '../auth/access.service.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { withTransaction } from '../commerce/wallet.service.js';
import { ConsultationModel } from '../consultations/consultation.model.js';
import { resolveRoles } from '../auth/auth.service.js';
import { mainRoleId } from '../roles/main-roles.js';
import { limitToAccount, MAIN_ROLES, missingPermissions, rolePermissions } from '../roles/permission-catalog.js';
import { visibleRoles } from '../roles/role.admin.js';
import { RoleModel } from '../roles/role.model.js';
import { nextCode } from './counter.model.js';
import { assertTypeVisible } from './user.access.js';
import { UserModel } from './user.model.js';

type Data = Record<string, unknown> & { password?: string; roleIds?: string[]; userType?: string };
const isSuper = (req: Request) => req.auth!.userType === 'super_admin';

/** Roles being added must belong to this business, and may not give more access than the person assigning them has. */
async function assertCanAssign(req: Request, next: string[] = [], prev: string[] = []) {
  const added = [...new Set(next)].filter((id) => !prev.includes(id));
  if (!added.length) return;
  const tenantIds = isSuper(req) ? [req.tenant!.id, null] : [req.tenant!.id];
  const roles = await RoleModel.find({ $and: [visibleRoles(req)], _id: { $in: added }, tenantId: { $in: tenantIds } }, { code: 1, name: 1, app: 1, permissionCodes: 1 }).lean();
  if (roles.length !== added.length) throw AppError.badRequest('Validation failed', { roleIds: ['One of the roles no longer exists'] });
  if (isSuper(req)) return;
  // Staff can only assign roles to accounts where the admin tabs of a role have no effect, so those don't count.
  const tooHigh = roles.filter((r) => missingPermissions(req.auth!.permissions, limitToAccount(rolePermissions(r), req.auth!.userType)).length);
  if (tooHigh.length) throw AppError.forbidden(`You can't assign a role with more access than you have: ${tooHigh.map((r) => r.name).join(', ')}`);
}

/**
 * Every account has one role. The chosen role replaces the earlier one; without a choice, a new account or type gets the
 * built-in role of its type. A new account sent with only a role gets its type from it. Returns the data to save.
 */
async function withOneRole(data: Data, req: Request, prev?: { userType: string; roleIds: string[] }): Promise<Data> {
  const tenantId = req.tenant!.id;
  if (!prev && !data.userType && data.roleIds?.length) {
    const codes = (await RoleModel.find({ _id: { $in: data.roleIds }, isSystem: true }, { code: 1 }).lean()).map((r) => r.code);
    const types = Object.keys(MAIN_ROLES).filter((t) => codes.includes(MAIN_ROLES[t]!));
    if (types.length > 1) throw AppError.badRequest('Validation failed', { roleIds: ['Choose only one of Super Admin, Tenant Admin, Tenant Staff, Astrologer and Customer'] });
    data = { ...data, userType: types[0] ?? 'tenant_staff' };
  }
  const userType = data.userType ?? prev?.userType ?? 'customer';
  const changed = !!prev && userType !== prev.userType;
  const sent = data.roleIds && [...new Set(data.roleIds)];
  // Accounts saved earlier with several roles keep them until another role is chosen.
  if (prev && !changed && (!sent || (sent.length === prev.roleIds.length && sent.every((id) => prev.roleIds.includes(id))))) return data;
  const main = await mainRoleId(tenantId, userType);
  // The built-in roles of the new and the old type give way to a role chosen besides them.
  const builtIn = [main, changed ? await mainRoleId(tenantId, prev.userType) : undefined].map(String);
  const chosen = (sent ?? []).filter((id) => !builtIn.includes(id));
  if (chosen.length > 1) throw AppError.badRequest('Validation failed', { roleIds: ['Choose only one role'] });
  if (chosen.length) return { ...data, roleIds: chosen };
  // A tenant admin saved without the built-in role has less access on purpose: clearing the roles doesn't raise it.
  if (!main || (prev && !changed && !sent?.length && userType === 'tenant_admin' && !prev.roleIds.includes(String(main)))) return data;
  return { ...data, roleIds: [String(main)] };
}

const withHash = async ({ password, ...rest }: Data) =>
  (password ? { ...rest, passwordHash: await argon2.hash(password, { type: argon2.argon2id }) } : rest) as Record<string, unknown>;

function assertContact({ email, mobile }: Data) {
  const missing = { ...(email ? {} : { email: ['Email is required'] }), ...(mobile ? {} : { mobile: ['Mobile is required'] }) };
  if (Object.keys(missing).length) throw AppError.badRequest('Validation failed', missing);
}

/** The New user form: an email and a mobile are both needed. An astrologer listed earlier can still get an account with one. */
export async function beforeCreateNewUser(input: Data, req: Request) {
  assertContact(input);
  return beforeCreateUser(input, req);
}

export async function beforeCreateUser(input: Data, req: Request) {
  const data = await withOneRole(input, req);
  if (data.userType === 'super_admin' && !isSuper(req)) throw AppError.forbidden('Only a Super Admin can create Super Admins');
  assertTypeVisible(req, data.userType ?? 'customer');
  await assertCanAssign(req, data.roleIds);
  return { ...(await withHash(data)), userCode: await nextCode(req.tenant!.id, 'user', 'USR'), authProvider: data.email ? 'email' : 'mobile' };
}

/** The Edit form: the account must have both after the change. Not checked for people who can't see or set an astrologer's. */
export async function beforeEditUser(input: Data, req: Request) {
  const data = await beforeUpdateUser(input, req);
  const saved = await UserModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id }, { userType: 1, email: 1, mobile: 1 }).lean();
  if (saved && (isSuper(req) || saved.userType !== 'astrologer')) assertContact({ email: input.email ?? saved.email, mobile: input.mobile ?? saved.mobile });
  return data;
}

export async function beforeUpdateUser(input: Data, req: Request) {
  const target = await UserModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id }, { tenantId: 1, userType: 1, roleIds: 1 }).lean();
  if (!target) throw AppError.notFound('User not found');
  const data = await withOneRole(input, req, { userType: target.userType, roleIds: target.roleIds.map(String) });
  assertTypeVisible(req, target.userType);
  if (data.userType) assertTypeVisible(req, data.userType);
  if (!isSuper(req)) {
    if (data.userType === 'super_admin') throw AppError.forbidden('Only a Super Admin can grant Super Admin');
    if (target.userType === 'super_admin') throw AppError.forbidden('Only a Super Admin can change a Super Admin account');
    if (target.userType === 'astrologer') { // their contact details are private (contact-privacy.ts)
      if (data.email !== undefined || data.mobile !== undefined) throw AppError.forbidden("Only a Super Admin can change an astrologer's email or mobile");
      if (data.userType && data.userType !== 'astrologer') throw AppError.forbidden('Only a Super Admin can change the type of an astrologer account');
    }
    // Changing the email or password of someone with more access would be a way to take over that access.
    const { permissions } = await resolveRoles(target as { tenantId: Types.ObjectId; userType: string; roleIds: Types.ObjectId[] });
    if (missingPermissions(req.auth!.permissions, permissions).length) throw AppError.forbidden("You can't change an account that has more access than you");
  }
  await assertCanAssign(req, data.roleIds, target.roleIds.map(String));
  return withHash(data);
}

/**
 * Deleting an account blocks sign-in and hides it from the lists. The record stays, because bookings and payments refer to
 * it, so it can be restored by setting the status back. An astrologer's profile is suspended with it: nobody could answer.
 */
export async function removeUser(id: string, req: Request) {
  const tenantId = req.tenant!.id;
  if (id === req.auth!.userId) throw AppError.conflict("You can't delete your own account");
  await beforeUpdateUser({ status: 'deleted' }, req); // the same limits as editing: not someone with more access
  const profiles = (await AstrologerModel.find({ tenantId, userId: id }, { _id: 1 }).lean()).map((a) => a._id);
  const open = await ConsultationModel.countDocuments({ tenantId, status: { $in: ['requested', 'confirmed', 'in_progress'] }, $or: [{ customerId: id }, { astrologerId: { $in: profiles } }] });
  if (open) throw AppError.conflict(`This account has ${open} open booking${open === 1 ? '' : 's'}. Complete or cancel ${open === 1 ? 'it' : 'them'} first.`);
  const before = await withTransaction(async (session) => {
    const user = await UserModel.findOneAndUpdate({ _id: id, tenantId }, { $set: { status: 'deleted' } }, { session, projection: { name: 1, status: 1 } }).lean();
    await AstrologerModel.updateMany({ _id: { $in: profiles } }, { $set: { status: 'suspended', isOnline: false } }, { session });
    return user;
  });
  clearAccessCache();
  return { before, after: { ...before, status: 'deleted' } };
}
