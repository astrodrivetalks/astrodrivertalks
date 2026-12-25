import type { Request } from 'express';
import { AppError } from '../../shared/errors/AppError.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { PayoutModel } from '../commerce/commerce.models.js';
import { ConsultationModel } from '../consultations/consultation.model.js';
import { UserModel } from '../users/user.model.js';

type Data = Record<string, unknown>;

/**
 * An astrologer with a sign-in account has one email and one phone, kept the same on the profile and the account.
 * Saving the profile (Admin → Astrologers) goes through here; saving the account is in astrologer-account.ts.
 */
export async function syncProfileContact(data: Data, req: Request): Promise<Data> {
  const tenantId = req.tenant!.id;
  const prev = req.params.id ? await AstrologerModel.findOne({ _id: req.params.id, tenantId }).select('+phone +email').lean() : null;
  const linked = prev?.userId ? String(prev.userId) : undefined;
  const userId = data.userId === undefined ? linked : (data.userId as string | null);
  const account = userId ? await UserModel.findOne({ _id: userId, tenantId }, { email: 1, mobile: 1 }).lean() : null;
  if (!account) return data;

  // Choosing another account: its details are the ones used to sign in, so the profile takes them over.
  if (userId !== linked) return { ...data, ...(account.email ? { email: account.email } : {}), ...(account.mobile ? { phone: account.mobile } : {}) };

  const set: Data = {};
  const unset: Data = {};
  if (data.email !== undefined && data.email !== (prev?.email ?? null)) {
    if (!data.email) throw AppError.badRequest('Validation failed', { email: ['The sign-in account needs an email.'] });
    set.email = data.email;
  }
  if (data.phone !== undefined && data.phone !== (prev?.phone ?? null)) (data.phone ? set : unset).mobile = data.phone ?? 1;
  for (const [field, key] of [['email', 'email'], ['mobile', 'phone']] as const) {
    if (set[field] && await UserModel.exists({ tenantId, [field]: set[field], _id: { $ne: userId } })) {
      throw new AppError(409, 'CONFLICT', 'Some details are already in use', { [key]: ['Another account already uses this.'] });
    }
  }
  if (Object.keys(set).length || Object.keys(unset).length) await UserModel.updateOne({ _id: userId, tenantId }, { $set: set, $unset: unset });
  return data;
}

/** Customers' bookings and the payouts refer to the profile, so an astrologer with either can't be deleted. */
export async function assertNoAstrologerHistory(id: string, req: Request) {
  const own = { tenantId: req.tenant!.id, astrologerId: id };
  if ((await ConsultationModel.exists(own)) || (await PayoutModel.exists(own))) {
    throw AppError.conflict('This astrologer has sessions or payouts and can’t be deleted. Set the profile status to Suspended instead.');
  }
}
