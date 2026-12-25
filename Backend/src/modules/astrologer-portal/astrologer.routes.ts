import { Router, type Request } from 'express';
import { z } from 'zod';
import { AppError } from '../../shared/errors/AppError.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { objectId, tags } from '../../shared/utils/zod.js';
import { auditChange } from '../audit/audit.middleware.js';
import { requirePermission as can } from '../auth/auth.middleware.js';
import { AstrologerModel, ReviewModel } from '../catalog/catalog.models.js';
import { PayoutModel } from '../commerce/commerce.models.js';
import { astrologerIdsOf } from '../consultations/session.service.js';
import { earningsOf } from './earnings.service.js';

/**
 * What a signed-in astrologer sees about their own work: profile, earnings and reviews. Mounted at /me/astrologer.
 * Everything is limited to the profiles linked to the account, so any other account gets empty lists.
 */
export const astrologerRouter = Router();

const ctx = (req: Request) => ({ tenantId: req.tenant!.id, userId: req.auth!.userId });
const page = z.object({ page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(50).optional() });

// Not the private phone and email, or the KYC notes: those are for admins.
const PROFILE = {
  displayName: 1, slug: 1, photoUrl: 1, headline: 1, bio: 1, gender: 1, experienceYears: 1, languages: 1, specializations: 1, city: 1,
  rates: 1, availability: 1, isOnline: 1, status: 1, kycStatus: 1, rating: 1, reviewCount: 1, consultationCount: 1, commissionPercent: 1,
};

astrologerRouter.get('/profiles', can('APP_ASTRO_PROFILE.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await AstrologerModel.find({ tenantId: req.tenant!.id, userId: req.auth!.userId }, PROFILE).sort({ createdAt: 1 }).lean() });
}));

/** Name, rates, commission, approval and KYC stay with the admins. */
const profileUpdate = z.object({
  isOnline: z.boolean(), headline: z.string().trim().max(140), bio: z.string().trim().max(4000), city: z.string().trim().max(80),
  gender: z.enum(['male', 'female', 'other', 'undisclosed']), experienceYears: z.number().int().min(0).max(80), languages: tags, specializations: tags,
}).partial();

astrologerRouter.patch('/profiles/:id', can('APP_ASTRO_PROFILE.WRITE'), asyncHandler(async (req, res) => {
  const { id } = z.object({ id: objectId }).parse(req.params);
  const data = profileUpdate.parse(req.body);
  const own = { _id: id, tenantId: req.tenant!.id, userId: req.auth!.userId };
  const before = await AstrologerModel.findOne(own, PROFILE).lean();
  if (!before) throw AppError.notFound('Astrologer profile not found');
  if (data.isOnline && before.status !== 'approved') throw AppError.badRequest('You can go online once your profile is approved');
  const after = await AstrologerModel.findOneAndUpdate(own, { $set: data }, { returnDocument: 'after', projection: PROFILE, runValidators: true }).lean();
  auditChange(req, { before, after });
  res.json({ success: true, data: after });
}));

astrologerRouter.get('/earnings', can('APP_ASTRO_EARNINGS.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await earningsOf(ctx(req)) });
}));

astrologerRouter.get('/payouts', can('APP_ASTRO_EARNINGS.READ'), asyncHandler(async (req, res) => {
  const { page: p = 1, limit = 20 } = page.parse(req.query);
  const filter = { tenantId: req.tenant!.id, astrologerId: { $in: await astrologerIdsOf(ctx(req)) } };
  const [items, total] = await Promise.all([
    PayoutModel.find(filter, { __v: 0, tenantId: 0 }).sort({ createdAt: -1 }).skip((p - 1) * limit).limit(limit).lean(),
    PayoutModel.countDocuments(filter),
  ]);
  res.json({ success: true, data: { items, total, page: p, limit } });
}));

/** Published reviews only: hidden and flagged ones are being moderated. */
astrologerRouter.get('/reviews', can('APP_ASTRO_REVIEWS.READ'), asyncHandler(async (req, res) => {
  const { page: p = 1, limit = 20 } = page.parse(req.query);
  const filter = { tenantId: req.tenant!.id, astrologerId: { $in: await astrologerIdsOf(ctx(req)) }, status: 'published' as const };
  const [items, groups] = await Promise.all([
    ReviewModel.find(filter, { rating: 1, comment: 1, customerName: 1, customerId: 1, createdAt: 1 }).sort({ createdAt: -1 }).skip((p - 1) * limit).limit(limit)
      .populate<{ customerId: { photoUrl?: string | null } | null }>('customerId', 'photoUrl').lean(),
    ReviewModel.aggregate<{ _id: number; n: number }>([{ $match: filter }, { $group: { _id: '$rating', n: { $sum: 1 } } }]),
  ]);
  const count = (rating: number) => groups.find((g) => g._id === rating)?.n ?? 0;
  const total = groups.reduce((sum, g) => sum + g.n, 0);
  const average = total ? Math.round((groups.reduce((sum, g) => sum + g._id * g.n, 0) / total) * 10) / 10 : 0;
  res.json({ success: true, data: { items: items.map(({ customerId, ...r }) => ({ ...r, customerPhotoUrl: customerId?.photoUrl })), total, page: p, limit, average, counts: [5, 4, 3, 2, 1].map((rating) => ({ rating, count: count(rating) })) } });
}));
