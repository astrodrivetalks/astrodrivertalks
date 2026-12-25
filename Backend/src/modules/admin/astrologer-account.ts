import type { Request } from 'express';
import type { Types } from 'mongoose';
import { z } from 'zod';
import { AppError } from '../../shared/errors/AppError.js';
import { flatten } from '../../shared/utils/flatten.js';
import { objectId } from '../../shared/utils/zod.js';
import { diff } from '../audit/audit.diff.js';
import { clearAccessCache } from '../auth/access.service.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { withTransaction } from '../commerce/wallet.service.js';
import { nextCode } from '../users/counter.model.js';
import { CONTACT_FIELDS, hideAstrologerContact } from '../users/contact-privacy.js';
import { beforeCreateUser, beforeUpdateUser } from '../users/user.admin.js';
import { UserModel } from '../users/user.model.js';
import { resources } from './resources.js';

/**
 * User Management saves an astrologer's account and profile as one form. Both are written in one transaction, with the
 * same rules as /admin/users and /admin/astrologers, so a mistake in one never leaves the other half saved.
 */
const accountSchema = resources.find((r) => r.name === 'users')!.create;
const profileResource = resources.find((r) => r.name === 'astrologers')!;
const profileSchema = profileResource.create.omit({ userId: true, email: true, phone: true }); // this account, and its email and mobile
const PRIVATE = profileResource.superAdminFields!;

/** The profile's private contact details are the account's. */
const contactOf = (u: { email?: string | null; mobile?: string | null }) => ({ ...(u.email ? { email: u.email } : {}), ...(u.mobile ? { phone: u.mobile } : {}) });

type Data = Record<string, unknown>;
const isSuper = (req: Request) => req.auth!.userType === 'super_admin';

/** Validates both halves, so the form gets every mistake at once. Profile errors are keyed `astrologer.<field>`. */
function parse(req: Request, account: z.ZodType, profile: z.ZodType) {
  const { astrologer, ...rest } = (req.body ?? {}) as Data;
  const a = account.safeParse(rest);
  const p = profile.safeParse(astrologer ?? {});
  if (!a.success || !p.success) {
    const errors: Record<string, string[] | undefined> = a.success ? {} : { ...z.flattenError(a.error).fieldErrors };
    if (!p.success) for (const [k, v] of Object.entries(z.flattenError(p.error).fieldErrors)) errors[`astrologer.${k}`] = v as string[];
    throw AppError.badRequest('Validation failed', errors);
  }
  return { account: { ...(a.data as Data), userType: 'astrologer' }, profile: p.data as Data };
}

async function assertFree(tenantId: Types.ObjectId, account: Data, profile: Data, userId?: string, profileId?: unknown) {
  const taken = (field: 'email' | 'mobile') => account[field] && UserModel.exists({ tenantId, [field]: account[field], _id: { $ne: userId } });
  const [email, mobile, slug] = await Promise.all([
    taken('email'), taken('mobile'), profile.slug ? AstrologerModel.exists({ tenantId, slug: profile.slug as string, _id: { $ne: profileId } }) : null,
  ]);
  const errors = {
    ...(email ? { email: ['Another account already uses this email.'] } : {}),
    ...(mobile ? { mobile: ['Another account already uses this mobile number.'] } : {}),
    ...(slug ? { 'astrologer.slug': ['Another astrologer already uses this. If it is the same person, open their profile under Astrologers instead.'] } : {}),
  };
  if (Object.keys(errors).length) throw new AppError(409, 'CONFLICT', 'Some details are already in use', errors);
}

/** One audit entry for both. The email and mobile are only recorded as changed. */
function audit(req: Request, user: { _id: unknown; name: string }, changes: { account: ReturnType<typeof diff>; profile: ReturnType<typeof diff> }) {
  req.audit = {
    resourceId: String(user._id), label: user.name,
    changes: [
      ...changes.account.map((c) => (CONTACT_FIELDS.includes(c.field) ? { field: c.field, to: '[hidden]' } : c)),
      ...changes.profile.filter((c) => !PRIVATE.includes(c.field)).map((c) => ({ ...c, field: `astrologer.${c.field}` })),
    ],
  };
}

const ownProfile = (tenantId: Types.ObjectId, userId: string) => AstrologerModel.findOne({ tenantId, userId }).sort({ createdAt: 1 });

export async function getAccountProfile(req: Request) {
  const q = ownProfile(req.tenant!.id, objectId.parse(req.params.id));
  if (isSuper(req)) q.select(PRIVATE.map((f) => `+${f}`).join(' '));
  return q.lean();
}

export async function createAstrologerAccount(req: Request) {
  const tenantId = req.tenant!.id;
  const { account, profile } = parse(req, accountSchema, profileSchema);
  await assertFree(tenantId, account, profile);
  const userData = await beforeCreateUser(account, req);
  const code = await nextCode(tenantId, 'astrologers', 'AST');
  const user = await withTransaction(async (session) => {
    const u = await new UserModel({ ...userData, tenantId }).save({ session });
    await AstrologerModel.create([{ ...profile, ...contactOf(u), code, tenantId, userId: u._id }], { session });
    return u;
  });
  const saved = await ownProfile(tenantId, String(user._id)).lean();
  audit(req, user, { account: diff(undefined, user.toJSON(), Object.keys(userData)), profile: diff(undefined, saved) });
  return hideAstrologerContact(req, user.toJSON());
}

/** Also turns another kind of account into an astrologer, creating the profile if it has none. */
export async function updateAstrologerAccount(req: Request) {
  const tenantId = req.tenant!.id;
  const id = objectId.parse(req.params.id);
  const [before, prev] = await Promise.all([UserModel.findOne({ _id: id, tenantId }).lean(), ownProfile(tenantId, id).lean()]);
  if (!before) throw AppError.notFound('User not found');
  const { account, profile } = parse(req, accountSchema.partial(), prev ? profileSchema.partial() : profileSchema);
  const userData = await beforeUpdateUser(account, req);
  await assertFree(tenantId, account, profile, id, prev?._id);
  const code = prev ? undefined : await nextCode(tenantId, 'astrologers', 'AST');
  const user = await withTransaction(async (session) => {
    const u = await UserModel.findOneAndUpdate({ _id: id, tenantId }, { $set: flatten(userData) }, { returnDocument: 'after', runValidators: true, session });
    if (!u) throw AppError.notFound('User not found');
    // Someone who can't see the contact details can't merge them either: two different values stay as they are.
    if (prev) await AstrologerModel.updateOne({ _id: prev._id, tenantId }, { $set: flatten({ ...profile, ...(isSuper(req) ? contactOf(u) : {}) }) }, { runValidators: true, session });
    else await AstrologerModel.create([{ ...profile, ...contactOf(u), code, tenantId, userId: u._id }], { session });
    return u;
  });
  clearAccessCache();
  const saved = await ownProfile(tenantId, id).lean();
  audit(req, user, { account: diff(before, user.toJSON(), Object.keys(userData)), profile: diff(prev, saved) });
  return hideAstrologerContact(req, user.toJSON());
}
