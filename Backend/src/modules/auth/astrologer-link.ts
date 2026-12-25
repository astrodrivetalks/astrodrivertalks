import type { HydratedDocument } from 'mongoose';
import { logger } from '../../config/logger.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { RoleModel } from '../roles/role.model.js';
import { UserModel, type User } from '../users/user.model.js';
import { clearAccessCache } from './access.service.js';
import { SessionModel } from './session.model.js';

/**
 * Makes an account the sign-in account of the astrologer profile that has its email (the private one, which only a
 * Super Admin can set). Call it only when the person has just proved the email is theirs (Google or an email code).
 * A profile that already has an account is left alone: an admin chose that one, and has to clear it first.
 */
export async function linkAstrologerProfile(user: HydratedDocument<User>, { wasVerified }: { wasVerified: boolean }) {
  if (!user.email || !['customer', 'astrologer'].includes(user.userType)) return; // never staff
  const open = { tenantId: user.tenantId, email: user.email, userId: null, status: { $in: ['pending', 'approved'] as const } };
  if (!(await AstrologerModel.exists(open))) return;

  if (user.userType === 'customer') {
    const roles = await RoleModel.find({ tenantId: user.tenantId, code: { $in: ['CUSTOMER', 'ASTROLOGER'] } }, { code: 1 }).lean();
    const id = (code: string) => roles.find((r) => r.code === code)?._id;
    const astrologer = id('ASTROLOGER');
    user.userType = 'astrologer';
    user.roleIds = [...user.roleIds.filter((r) => !r.equals(id('CUSTOMER') ?? '')), ...(astrologer ? [astrologer] : [])];
    if (!wasVerified) {
      // Anyone could have registered with this email before, so what they set up must not open the astrologer's account.
      user.set({ mobile: undefined, isMobileVerified: false });
      await UserModel.updateOne({ _id: user._id }, { $unset: { passwordHash: 1 } }); // not loaded on `user`, so save() can't remove it
      await SessionModel.updateMany({ tenantId: user.tenantId, userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
    }
    await user.save();
  }
  await AstrologerModel.updateMany(open, { $set: { userId: user._id } });
  clearAccessCache();
  logger.info({ userId: String(user._id) }, 'Astrologer profile linked by verified email');
}
