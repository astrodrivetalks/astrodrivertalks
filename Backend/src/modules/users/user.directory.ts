import type { Request } from 'express';
import type { Types } from 'mongoose';
import { z } from 'zod';
import { escapeRegex } from '../../shared/utils/flatten.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { accountSearch, hideAstrologerContact } from './contact-privacy.js';
import { roleScope, visibleRoles } from '../roles/role.admin.js';
import { RoleModel } from '../roles/role.model.js';
import { visibleUserTypes } from './user.access.js';
import { USER_TYPES, UserModel } from './user.model.js';

/** Shown as the status of an astrologer who has no sign-in account, and accepted as a status filter. */
const NO_ACCOUNT = 'no_account';
const blank = (v: unknown) => (v === '' ? undefined : v);
const query = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  userType: z.preprocess(blank, z.enum(USER_TYPES).optional()),
  role: z.preprocess(blank, z.string().trim().max(64).optional()), // a role code: only the accounts that have it
  status: z.preprocess(blank, z.enum(['active', 'pending', 'suspended', 'deleted', NO_ACCOUNT]).optional()),
});

interface Row { _id: Types.ObjectId; kind: 'account' | 'astrologer'; name: string; isAi?: boolean; photoUrl?: string; email?: string; userType: string; status: string; lastLoginAt?: Date; roleIds?: Types.ObjectId[] }
const PROFILE = { displayName: 1, photoUrl: 1, specializations: 1, status: 1, userId: 1 }; // never the private phone or email

/**
 * The User Management list: every account, with its astrologer profile if it has one, plus one row for each astrologer
 * without an account. Astrologer details need READ on Astrologers; without it the list has accounts only.
 */
export async function userDirectory(req: Request) {
  const { page, limit, q, userType, role, status } = query.parse(req.query);
  const tenantId = req.tenant!.id;
  const auth = req.auth!;
  const astrologers = auth.userType === 'super_admin' || auth.permissions.includes('ASTROLOGERS.READ');
  const types = visibleUserTypes(req).filter((t) => !userType || t === userType);
  const rx = q ? new RegExp(escapeRegex(q), 'i') : undefined;
  const profileMatch = { tenantId, ...(rx ? { $or: ['displayName', 'code', 'city', 'specializations'].map((f) => ({ [f]: rx })) } : {}) };

  const accountMatch: Record<string, unknown> = { tenantId, userType: { $in: types }, status: status ?? { $ne: 'deleted' } };
  if (role) accountMatch.roleIds = { $in: await RoleModel.distinct('_id', { $and: [roleScope(req), visibleRoles(req)], code: role.toUpperCase() }) };
  if (rx) {
    const owners = astrologers ? await AstrologerModel.distinct('userId', profileMatch) : [];
    accountMatch.$or = [...['name', 'email', 'mobile', 'userCode'].map((f) => accountSearch(req)(f, rx)), { _id: { $in: owners } }];
  }
  const withoutAccount = astrologers && !role && types.includes('astrologer') && (!status || status === NO_ACCOUNT);

  const [result] = await UserModel.aggregate<{ items: Row[]; total: { n: number }[] }>([
    { $match: accountMatch }, // status no_account matches no account, which leaves the astrologers below
    { $project: { kind: { $literal: 'account' }, name: 1, photoUrl: 1, email: 1, userType: 1, roleIds: 1, status: 1, lastLoginAt: 1, createdAt: 1 } },
    ...(withoutAccount ? [{ $unionWith: {
      coll: AstrologerModel.collection.name,
      pipeline: [
        { $match: profileMatch },
        { $lookup: { from: UserModel.collection.name, localField: 'userId', foreignField: '_id', pipeline: [{ $project: { _id: 1 } }], as: 'account' } },
        { $match: { account: { $size: 0 } } },
        { $project: { kind: { $literal: 'astrologer' }, name: '$displayName', isAi: 1, photoUrl: 1, userType: { $literal: 'astrologer' }, status: { $literal: NO_ACCOUNT }, createdAt: 1 } },
      ],
    } }] : []),
    { $sort: { createdAt: -1, _id: -1 } },
    { $facet: { items: [{ $skip: (page - 1) * limit }, { $limit: limit }], total: [{ $count: 'n' }] } },
  ]);
  const rows = result?.items ?? [];

  const ids = rows.map((r) => r._id);
  const profiles = astrologers ? await AstrologerModel.find({ tenantId, $or: [{ userId: { $in: ids } }, { _id: { $in: ids } }] }, PROFILE).lean() : [];
  const roles = await RoleModel.find({ ...visibleRoles(req), _id: { $in: rows.flatMap((r) => r.roleIds ?? []) } }, { code: 1, name: 1 }).sort({ name: 1 }).lean();
  const items = rows.map(({ roleIds, ...row }) => {
    const held = (roleIds ?? []).map(String);
    const named = roles.filter((x) => held.includes(String(x._id))).map((x) => ({ code: x.code, name: x.name }));
    // Left out when the account only has roles this person may not see, so it isn't shown as having none.
    const r = { ...row, ...(row.kind === 'account' && (named.length || !held.length) ? { roles: named } : {}) };
    const own = profiles.filter((p) => String(r.kind === 'account' ? p.userId : p._id) === String(r._id));
    if (!own.length) return r;
    return { ...r, photoUrl: r.photoUrl ?? own[0].photoUrl, astrologer: { displayName: own.map((p) => p.displayName).join(', '), specializations: [...new Set(own.flatMap((p) => p.specializations))], status: own[0].status } };
  });
  return { items: hideAstrologerContact(req, items), total: result?.total[0]?.n ?? 0, page, limit };
}
