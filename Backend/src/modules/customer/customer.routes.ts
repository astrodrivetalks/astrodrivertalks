import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import type { Types } from 'mongoose';
import { z } from 'zod';
import { authenticate, requirePermission as can } from '../auth/auth.middleware.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { flatten } from '../../shared/utils/flatten.js';
import { objectId } from '../../shared/utils/zod.js';
import { TransactionModel, WalletLedgerModel } from '../commerce/commerce.models.js';
import { env } from '../../config/environment.js';
import { payments } from '../commerce/provider.service.js';
import * as recharges from '../commerce/recharge.service.js';
import { getOrCreateWallet } from '../commerce/wallet.service.js';
import { PromoCodeModel } from '../growth/growth.models.js';
import { ConsultationModel } from '../consultations/consultation.model.js';
import { AstrologerModel, ReviewModel } from '../catalog/catalog.models.js';
import { currentTerms, NO_SHOW_MINUTES } from '../consultations/cancellation.js';
import * as purchases from '../consultations/purchase.service.js';
import * as consultations from '../consultations/consultation.service.js';
import { astrologerIdsOf, completeOverdue } from '../consultations/session.service.js';
import { sessionRouter } from '../consultations/session.routes.js';
import { astrologerRouter } from '../astrologer-portal/astrologer.routes.js';
import { ownPhotoRouter } from '../uploads/photo.routes.js';
import { SupportTicketModel } from '../support/ticket.model.js';
import { UserModel } from '../users/user.model.js';
import { auditChange } from '../audit/audit.middleware.js';
import { nextCode } from '../users/counter.model.js';

export const customerRouter = Router();
customerRouter.use(authenticate);

const ctx = (req: Parameters<typeof authenticate>[0]) => ({ tenantId: req.tenant!.id, userId: req.auth!.userId });
const page = z.object({ page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(50).optional() });

customerRouter.get('/wallet', can('APP_WALLET.READ'), asyncHandler(async (req, res) => {
  const [w, { state, options }] = await Promise.all([getOrCreateWallet(req.tenant!.id, req.auth!.userId), payments(req.tenant!.id)]);
  res.json({ success: true, data: { currency: w!.currency, balanceMinor: w!.balanceMinor, bonusMinor: w!.bonusMinor, totalMinor: w!.balanceMinor + w!.bonusMinor, payment: { state, options: options.map((o) => ({ provider: o.provider, test: o.environment === 'sandbox' })) } } });
}));

customerRouter.get('/wallet/ledger', can('APP_WALLET.READ'), asyncHandler(async (req, res) => {
  const { page: p = 1, limit = 20 } = page.parse(req.query);
  const filter = { tenantId: req.tenant!.id, userId: req.auth!.userId };
  const [items, total] = await Promise.all([
    WalletLedgerModel.find(filter, { __v: 0, tenantId: 0, idempotencyKey: 0 }).sort({ createdAt: -1 }).skip((p - 1) * limit).limit(limit).lean(),
    WalletLedgerModel.countDocuments(filter),
  ]);
  res.json({ success: true, data: { items, total, page: p, limit } });
}));

/** Validates a promo code against an amount; returns the discount the server will apply. */
async function evaluatePromo(tenantId: Types.ObjectId, code: string | undefined, amountMinor: number, appliesTo: string) {
  if (!code) return { discountMinor: 0 };
  const now = new Date();
  const p = await PromoCodeModel.findOne({ tenantId, code: code.toUpperCase(), status: 'active' }).lean();
  const invalid = AppError.badRequest('This promo code is not valid for this purchase');
  if (!p || !p.appliesTo.includes(appliesTo)) throw invalid;
  if ((p.startsAt && p.startsAt > now) || (p.endsAt && p.endsAt < now)) throw invalid;
  if (p.totalLimit && p.usedCount >= p.totalLimit) throw invalid;
  if (amountMinor < (p.minOrderMinor ?? 0)) throw AppError.badRequest(`Minimum amount for this code is ₹${(p.minOrderMinor ?? 0) / 100}`);
  let discountMinor = p.discountType === 'percent' ? Math.floor((amountMinor * p.value) / 100) : p.value;
  if (p.maxDiscountMinor) discountMinor = Math.min(discountMinor, p.maxDiscountMinor);
  return { discountMinor: Math.min(discountMinor, amountMinor), promo: p };
}

customerRouter.post('/wallet/promo-check', can('APP_WALLET.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({ code: z.string().trim().min(2), amountMinor: z.number().int().min(100) }).parse(req.body);
  const { discountMinor } = await evaluatePromo(req.tenant!.id, b.code, b.amountMinor, 'wallet_recharge');
  res.json({ success: true, data: { discountMinor, bonusMinor: discountMinor } });
}));

/** Where a payment page sends the customer back to: the site the request came from, if it is ours. The wallet page checks the payment and goes on from there. */
const returnTo = (req: Request) => `${env.CORS_ORIGINS.find((o) => o === req.header('origin')) ?? env.CORS_ORIGINS[0] ?? ''}/account/wallet`;

/** Wallet recharge. With a payment provider this returns `checkout`, to open its payment window; the money is added after `confirm`. */
customerRouter.post('/wallet/recharge', can('APP_WALLET.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({
    amountMinor: z.number().int().min(100, 'Minimum ₹1').max(10_000_000),
    promoCode: z.string().trim().optional(),
    idempotencyKey: z.string().min(8).max(80).optional(),
    provider: z.enum(['razorpay', 'stripe']).optional(), // the default one when left out
  }).parse(req.body);
  const { discountMinor, promo } = await evaluatePromo(req.tenant!.id, b.promoCode, b.amountMinor, 'wallet_recharge');
  const result = await recharges.start(ctx(req), { amountMinor: b.amountMinor, bonusMinor: discountMinor, promoCode: promo?.code, key: b.idempotencyKey ?? crypto.randomUUID(), provider: b.provider, returnTo: returnTo(req) });
  auditChange(req, { after: result.transaction });
  res.status(201).json({ success: true, data: result });
}));

customerRouter.post('/wallet/recharge/confirm', can('APP_WALLET.WRITE'), asyncHandler(async (req, res) => {
  const id = z.string().min(5).max(100);
  const b = z.object({ orderId: id, paymentId: id, signature: z.string().max(200) }).parse(req.body);
  const result = await recharges.confirm(ctx(req), b);
  auditChange(req, { after: result.transaction });
  res.json({ success: true, data: result });
}));

customerRouter.post('/wallet/sync', can('APP_WALLET.WRITE'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await recharges.sync(ctx(req)) });
}));

customerRouter.get('/transactions', can('APP_WALLET.READ'), asyncHandler(async (req, res) => {
  const { page: p = 1, limit = 20 } = page.parse(req.query);
  const filter = { tenantId: req.tenant!.id, userId: req.auth!.userId };
  const [items, total] = await Promise.all([
    TransactionModel.find(filter, { idempotencyKey: 0, __v: 0 }).sort({ createdAt: -1 }).skip((p - 1) * limit).limit(limit).populate('astrologerId', 'displayName slug').lean(),
    TransactionModel.countDocuments(filter),
  ]);
  res.json({ success: true, data: { items, total, page: p, limit } });
}));

customerRouter.get('/consultations', can('APP_CONSULTATIONS.READ'), asyncHandler(async (req, res) => {
  const { page: p = 1, limit = 20, as = 'customer', view } = page.extend({ as: z.enum(['customer', 'astrologer']).optional(), view: z.enum(['upcoming']).optional() }).parse(req.query);
  const mine = { tenantId: req.tenant!.id, ...(as === 'astrologer' ? { astrologerId: { $in: await astrologerIdsOf(ctx(req)) } } : { customerId: req.auth!.userId }) };
  await completeOverdue(mine);
  // Upcoming: sessions to start now first, then by scheduled time.
  const filter = { ...mine, ...(view ? { status: { $in: ['requested' as const, 'confirmed' as const, 'in_progress' as const] } } : {}) };
  const [items, total] = await Promise.all([
    ConsultationModel.find(filter).sort(view ? { scheduledAt: 1, createdAt: 1 } : { createdAt: -1 }).skip((p - 1) * limit).limit(limit).populate('astrologerId', 'displayName slug photoUrl').populate('customerId', 'name photoUrl').lean(),
    ConsultationModel.countDocuments(filter),
  ]);
  const reviewed = new Set((await ReviewModel.find({ tenantId: req.tenant!.id, consultationId: { $in: items.map((c) => c._id) } }, { consultationId: 1 }).lean()).map((r) => String(r.consultationId)));
  res.json({ success: true, data: { items: items.map((c) => ({ ...c, reviewed: reviewed.has(String(c._id)) })), total, page: p, limit } });
}));

const key = z.string().min(8).max(80);
const provider = z.enum(['razorpay', 'stripe']).optional(); // the default one when left out
const booking = z.object({
  astrologerId: objectId, type: z.enum(['chat', 'audio', 'video']), mode: z.enum(['instant', 'scheduled']),
  scheduledAt: z.coerce.date().optional(), durationMinutes: z.number().int().min(5).max(120),
  birthProfileIds: z.array(objectId).max(25).optional(), birthProfileId: objectId.optional(), notes: z.string().max(1000).optional(), idempotencyKey: key.optional(),
});

/** Books and pays directly, without topping up the wallet first. Answers like /wallet/recharge, plus `consultationId` once it is booked. */
customerRouter.post('/consultations/pay', can('APP_CONSULTATIONS.WRITE'), can('APP_WALLET.WRITE'), asyncHandler(async (req, res) => {
  const { idempotencyKey, provider: p, birthProfileId: _old, ...input } = booking.extend({ idempotencyKey: key, provider }).parse(req.body);
  const started = await recharges.startedAmount(ctx(req), idempotencyKey);
  const { amountMinor, rateMinor } = started ? { amountMinor: started, rateMinor: 0 } : await consultations.quote(ctx(req), input);
  const result = await recharges.start(ctx(req), { amountMinor, bonusMinor: 0, key: idempotencyKey, provider: p, returnTo: returnTo(req), purchase: { kind: 'booking', input, rateMinor } });
  auditChange(req, { after: result.transaction });
  res.status(201).json({ success: true, data: result });
}));

/** More time for a running session, or to continue one that just ended. From the wallet, or paid directly. */
customerRouter.post('/consultations/:id/more', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res, next) => {
  const consultationId = objectId.parse(req.params.id);
  const b = z.object({ minutes: z.number().int().min(5).max(60), pay: z.enum(['wallet', 'direct']), provider, idempotencyKey: key }).parse(req.body);
  if (b.pay === 'direct') { res.locals.more = { ...b, consultationId }; return next(); }
  const data = await purchases.buyMore(ctx(req), { consultationId, minutes: b.minutes, idempotencyKey: b.idempotencyKey });
  res.status(201).json({ success: true, data });
}), can('APP_WALLET.WRITE'), asyncHandler(async (req, res) => {
  const { consultationId, minutes, provider: p, idempotencyKey } = res.locals.more as { consultationId: string; minutes: number; provider?: 'razorpay' | 'stripe'; idempotencyKey: string };
  const started = await recharges.startedAmount(ctx(req), idempotencyKey);
  const { amountMinor, rateMinor } = started ? { amountMinor: started, rateMinor: 0 } : await purchases.quoteMore(ctx(req), consultationId, minutes);
  const result = await recharges.start(ctx(req), { amountMinor, bonusMinor: 0, key: idempotencyKey, provider: p, returnTo: returnTo(req), purchase: { kind: 'more', consultationId, minutes, rateMinor } });
  res.status(201).json({ success: true, data: result });
}));

customerRouter.post('/consultations', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res) => {
  const b = booking.extend({ free: z.boolean().optional() }).parse(req.body);
  const birthProfileIds = b.birthProfileIds ?? (b.birthProfileId ? [b.birthProfileId] : []); // older clients send one
  const c = await consultations.book(ctx(req), { ...b, birthProfileIds, idempotencyKey: b.idempotencyKey ?? crypto.randomUUID() });
  auditChange(req, { after: c });
  res.status(201).json({ success: true, data: c });
}));

/** The free chat with this astrologer: how many messages, or 0 when there is none or it was used. */
customerRouter.get('/free-session', can('APP_CONSULTATIONS.READ'), asyncHandler(async (req, res) => {
  const { astrologerId } = z.object({ astrologerId: objectId }).parse(req.query);
  res.json({ success: true, data: { chats: await consultations.freeChats(ctx(req), astrologerId) } });
}));

/** The terms a booking made now would have. */
customerRouter.get('/cancellation-terms', can('APP_CONSULTATIONS.READ'), asyncHandler(async (req, res) => {
  const { type, mode } = booking.pick({ type: true, mode: true }).parse(req.query);
  res.json({ success: true, data: { ...(await currentTerms(req.tenant!.id, type, mode)), noShowMinutes: NO_SHOW_MINUTES } });
}));
customerRouter.get('/consultations/:id/cancel-quote', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await consultations.cancelQuote(ctx(req), objectId.parse(req.params.id)) });
}));
customerRouter.post('/consultations/:id/cancel', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({ reason: z.string().max(300).optional(), expectedRefundMinor: z.number().int().min(0).optional(), to: z.enum(['wallet', 'original_method']).optional() }).parse(req.body ?? {});
  const before = await ConsultationModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id, customerId: req.auth!.userId }).lean();
  const after = await consultations.cancel(ctx(req), String(req.params.id), b);
  auditChange(req, { before, after });
  res.json({ success: true, data: after });
}));

customerRouter.post('/consultations/:id/review', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().max(1000).optional() }).parse(req.body);
  const after = await consultations.review(ctx(req), String(req.params.id), b.rating, b.comment);
  auditChange(req, { after });
  res.status(201).json({ success: true, data: after });
}));

customerRouter.use('/consultations', sessionRouter);
customerRouter.use('/astrologer', astrologerRouter);
customerRouter.use(ownPhotoRouter);

/** The signed-in astrologer's own profile (linked in Admin → Astrologers) and the kinds of session it offers. */
const OWN_PROFILE = { displayName: 1, availability: 1, rates: 1 };
customerRouter.get('/astrologer-profiles', can('APP_CONSULTATIONS.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await AstrologerModel.find({ tenantId: req.tenant!.id, userId: req.auth!.userId }, OWN_PROFILE).lean() });
}));
customerRouter.patch('/astrologer-profiles/:id', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res) => {
  const { id } = z.object({ id: objectId }).parse(req.params);
  const flag = z.boolean().optional();
  const { availability } = z.object({ availability: z.object({ chat: flag, audio: flag, video: flag }) }).parse(req.body);
  const own = { _id: id, tenantId: req.tenant!.id, userId: req.auth!.userId };
  const before = await AstrologerModel.findOne(own, OWN_PROFILE).lean();
  const after = await AstrologerModel.findOneAndUpdate(own, { $set: flatten({ availability }) }, { returnDocument: 'after', projection: OWN_PROFILE }).lean();
  if (!after) throw AppError.notFound('Astrologer profile not found');
  auditChange(req, { before, after });
  res.json({ success: true, data: after });
}));

customerRouter.get('/tickets', can('APP_SUPPORT.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await SupportTicketModel.find({ tenantId: req.tenant!.id, userId: req.auth!.userId }).sort({ createdAt: -1 }).limit(50).lean() });
}));

customerRouter.post('/tickets', can('APP_SUPPORT.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({
    subject: z.string().trim().min(3).max(140), body: z.string().trim().min(5).max(4000),
    category: z.enum(['payment', 'refund', 'consultation', 'account', 'privacy', 'technical', 'other']).optional(),
    consultationId: objectId.optional(),
  }).parse(req.body);
  const user = await UserModel.findById(req.auth!.userId, { name: 1 }).lean();
  const t = await SupportTicketModel.create({
    tenantId: req.tenant!.id, code: await nextCode(req.tenant!.id, 'tickets', 'TKT'), userId: req.auth!.userId, customerName: user?.name,
    subject: b.subject, category: b.category, consultationId: b.consultationId,
    messages: [{ authorId: req.auth!.userId, authorType: 'customer', body: b.body }],
  });
  auditChange(req, { after: t.toJSON() });
  res.status(201).json({ success: true, data: t });
}));

customerRouter.post('/tickets/:id/messages', can('APP_SUPPORT.WRITE'), asyncHandler(async (req, res) => {
  const { id } = z.object({ id: objectId }).parse(req.params);
  const b = z.object({ body: z.string().trim().min(1).max(4000) }).parse(req.body);
  const t = await SupportTicketModel.findOneAndUpdate(
    { _id: id, tenantId: req.tenant!.id, userId: req.auth!.userId, status: { $nin: ['closed'] }, 'messages.199': { $exists: false } },
    { $push: { messages: { authorId: req.auth!.userId, authorType: 'customer', body: b.body } }, $set: { status: 'open' } },
    { returnDocument: 'after' },
  ).lean();
  if (!t) throw AppError.badRequest('This ticket is closed or cannot take more replies');
  req.audit = { label: t.subject };
  res.status(201).json({ success: true, data: t });
}));
