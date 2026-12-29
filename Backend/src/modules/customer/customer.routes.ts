import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission as can } from '../auth/auth.middleware.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { flatten } from '../../shared/utils/flatten.js';
import { objectId } from '../../shared/utils/zod.js';
import { TransactionModel, WalletLedgerModel } from '../commerce/commerce.models.js';
import { credit, getOrCreateWallet, withTransaction } from '../commerce/wallet.service.js';
import { PromoCodeModel } from '../growth/growth.models.js';
import { ConsultationModel } from '../consultations/consultation.model.js';
import { AstrologerModel, ReviewModel } from '../catalog/catalog.models.js';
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
  const w = await getOrCreateWallet(req.tenant!.id, req.auth!.userId);
  res.json({ success: true, data: { currency: w!.currency, balanceMinor: w!.balanceMinor, bonusMinor: w!.bonusMinor, totalMinor: w!.balanceMinor + w!.bonusMinor } });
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
async function evaluatePromo(tenantId: Parameters<typeof credit>[0]['tenantId'], code: string | undefined, amountMinor: number, appliesTo: string) {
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

/**
 * Wallet recharge. DEMO PROVIDER: the payment is marked successful immediately.
 * Replace with a real provider order + signed webhook confirmation before going live.
 */
customerRouter.post('/wallet/recharge', can('APP_WALLET.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({
    amountMinor: z.number().int().min(100, 'Minimum ₹1').max(10_000_000),
    promoCode: z.string().trim().optional(),
    idempotencyKey: z.string().min(8).max(80).optional(),
  }).parse(req.body);
  const key = b.idempotencyKey ?? crypto.randomUUID();
  const { discountMinor, promo } = await evaluatePromo(req.tenant!.id, b.promoCode, b.amountMinor, 'wallet_recharge');

  const result = await withTransaction(async (session) => {
    const dup = await TransactionModel.findOne({ tenantId: req.tenant!.id, idempotencyKey: key }).session(session);
    if (dup) return dup.toObject();
    const [txn] = await TransactionModel.create([{
      tenantId: req.tenant!.id, code: await nextCode(req.tenant!.id, 'transactions', 'TXN'), userId: req.auth!.userId,
      type: 'wallet_recharge', grossMinor: b.amountMinor, discountMinor: 0, netMinor: b.amountMinor, currency: 'INR',
      promoCode: promo?.code, provider: 'demo', providerRef: `demo_${crypto.randomBytes(6).toString('hex')}`, method: 'upi',
      status: 'successful', idempotencyKey: key,
    }], { session });
    await credit({ tenantId: req.tenant!.id, userId: req.auth!.userId, amountMinor: b.amountMinor, category: 'recharge', session,
      reference: { type: 'transaction', id: String(txn._id) }, description: `Wallet recharge ${txn.code}`, idempotencyKey: `recharge:${key}` });
    if (discountMinor > 0) {
      // Promo value is granted as bonus balance (spent first on consultations).
      await credit({ tenantId: req.tenant!.id, userId: req.auth!.userId, amountMinor: discountMinor, category: 'bonus', balanceType: 'bonus', session,
        reference: { type: 'promo', id: promo!.code }, description: `Promo ${promo!.code} bonus`, idempotencyKey: `recharge:${key}` });
      await PromoCodeModel.updateOne({ _id: promo!._id }, { $inc: { usedCount: 1 } }, { session });
    }
    return txn.toObject();
  });
  auditChange(req, { after: result });
  res.status(201).json({ success: true, data: { transaction: result, bonusMinor: discountMinor, demo: true } });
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

customerRouter.post('/consultations', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({
    astrologerId: objectId, type: z.enum(['chat', 'audio', 'video']), mode: z.enum(['instant', 'scheduled']),
    scheduledAt: z.coerce.date().optional(), durationMinutes: z.number().int().min(5).max(120),
    birthProfileIds: z.array(objectId).max(25).optional(), birthProfileId: objectId.optional(), notes: z.string().max(1000).optional(), idempotencyKey: z.string().min(8).max(80).optional(),
  }).parse(req.body);
  const birthProfileIds = b.birthProfileIds ?? (b.birthProfileId ? [b.birthProfileId] : []); // older clients send one
  const c = await consultations.book(ctx(req), { ...b, birthProfileIds, idempotencyKey: b.idempotencyKey ?? crypto.randomUUID() });
  auditChange(req, { after: c });
  res.status(201).json({ success: true, data: c });
}));

customerRouter.post('/consultations/:id/cancel', can('APP_CONSULTATIONS.WRITE'), asyncHandler(async (req, res) => {
  const b = z.object({ reason: z.string().max(300).optional() }).parse(req.body ?? {});
  const before = await ConsultationModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id, customerId: req.auth!.userId }).lean();
  const after = await consultations.cancel(ctx(req), String(req.params.id), b.reason);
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
