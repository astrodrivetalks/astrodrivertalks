import { Router } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { escapeRegex } from '../../shared/utils/flatten.js';
import { AstrologerModel, AstrologyServiceModel, ReviewModel } from '../catalog/catalog.models.js';
import { publicImage, REDIRECT_SECONDS } from '../uploads/upload.service.js';
import { BannerModel, ContentPageModel, FaqModel, HoroscopeModel } from '../content/content.models.js';

const PUBLIC_ASTROLOGER = '-commissionPercent -kycStatus -kycNotes -userId -__v';

export const publicRouter = Router();
publicRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'public, max-age=60');
  next();
});

/** Public images (profile photos, banners). The bucket is private, so this redirects to a link that works for a while. */
publicRouter.get('/images/:fileId', asyncHandler(async (req, res) => {
  const url = await publicImage(z.uuid('Invalid image').parse(req.params.fileId));
  // The website is on another domain, and helmet only allows the same one by default.
  res.set({ 'cache-control': `public, max-age=${REDIRECT_SECONDS}`, 'cross-origin-resource-policy': 'cross-origin' }).redirect(302, url);
}));

publicRouter.get('/astrologers', asyncHandler(async (req, res) => {
  const q = z.object({
    q: z.string().trim().max(60).optional(),
    specialization: z.string().optional(),
    language: z.string().optional(),
    type: z.enum(['chat', 'audio', 'video']).optional(),
    online: z.enum(['true']).optional(),
    featured: z.enum(['true']).optional(),
    sort: z.enum(['recommended', 'rating', 'experience', 'price_low', 'price_high']).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(48).optional(),
  }).parse(req.query);
  const filter: Record<string, unknown> = { tenantId: req.tenant!.id, status: 'approved' };
  if (q.q) filter.$or = ['displayName', 'specializations', 'languages', 'city'].map((f) => ({ [f]: new RegExp(escapeRegex(q.q!), 'i') }));
  if (q.specialization) filter.specializations = q.specialization;
  if (q.language) filter.languages = q.language;
  if (q.type) filter[`availability.${q.type}`] = true;
  if (q.online) filter.isOnline = true;
  if (q.featured) filter.featured = true;
  const sorts = {
    recommended: { isOnline: -1, featured: -1, rating: -1 },
    rating: { rating: -1, reviewCount: -1 },
    experience: { experienceYears: -1 },
    price_low: { 'rates.chat': 1 },
    price_high: { 'rates.chat': -1 },
  } as const;
  const page = q.page ?? 1;
  const limit = q.limit ?? 24;
  const [items, total] = await Promise.all([
    AstrologerModel.find(filter, PUBLIC_ASTROLOGER).sort(sorts[q.sort ?? 'recommended']).skip((page - 1) * limit).limit(limit).lean(),
    AstrologerModel.countDocuments(filter),
  ]);
  res.json({ success: true, data: { items, total, page, limit } });
}));

publicRouter.get('/astrologers/:slug', asyncHandler(async (req, res) => {
  const a = await AstrologerModel.findOne({ tenantId: req.tenant!.id, slug: req.params.slug, status: 'approved' }, PUBLIC_ASTROLOGER).lean();
  if (!a) throw AppError.notFound('Astrologer not found');
  const reviews = await ReviewModel.find({ tenantId: req.tenant!.id, astrologerId: a._id, status: 'published' }, { customerName: 1, rating: 1, comment: 1, createdAt: 1 })
    .sort({ createdAt: -1 }).limit(10).lean();
  res.json({ success: true, data: { astrologer: a, reviews } });
}));

publicRouter.get('/horoscopes', asyncHandler(async (req, res) => {
  const q = z.object({
    period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
    date: z.iso.date().optional(),
    sign: z.string().toUpperCase().optional(),
    language: z.string().optional(),
  }).parse(req.query);
  const base = { tenantId: req.tenant!.id, status: 'published', period: q.period ?? 'daily', language: q.language ?? 'en', ...(q.sign ? { signCode: q.sign } : {}) };
  // Requested date, or the most recent published date on or before today.
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const latest = q.date ?? (await HoroscopeModel.findOne({ ...base, date: { $lte: today } }, { date: 1 }).sort({ date: -1 }).lean())?.date;
  const items = latest ? await HoroscopeModel.find({ ...base, date: latest }, { __v: 0, tenantId: 0 }).lean() : [];
  res.json({ success: true, data: { date: latest ?? null, items } });
}));

publicRouter.get('/banners', asyncHandler(async (req, res) => {
  const now = new Date();
  const filter: Record<string, unknown> = {
    tenantId: req.tenant!.id, status: 'published',
    $and: [{ $or: [{ startsAt: null }, { startsAt: { $lte: now } }] }, { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] }],
  };
  if (typeof req.query.placement === 'string') filter.placement = req.query.placement;
  const items = await BannerModel.find(filter, { __v: 0, tenantId: 0 }).sort({ order: 1 }).lean();
  res.json({ success: true, data: items });
}));

publicRouter.get('/faqs', asyncHandler(async (req, res) => {
  res.json({ success: true, data: await FaqModel.find({ tenantId: req.tenant!.id, status: 'published' }, { question: 1, answer: 1, category: 1 }).sort({ order: 1 }).lean() });
}));

publicRouter.get('/services', asyncHandler(async (req, res) => {
  res.json({ success: true, data: await AstrologyServiceModel.find({ tenantId: req.tenant!.id, status: 'active' }, { __v: 0, tenantId: 0 }).sort({ priceMinor: 1 }).lean() });
}));

publicRouter.get('/pages/:slug', asyncHandler(async (req, res) => {
  const page = await ContentPageModel.findOne({ tenantId: req.tenant!.id, slug: req.params.slug, status: 'published' }, { __v: 0, tenantId: 0 }).lean();
  if (!page) throw AppError.notFound('Page not found');
  res.json({ success: true, data: page });
}));
