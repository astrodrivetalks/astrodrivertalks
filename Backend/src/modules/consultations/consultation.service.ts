import type { Types } from 'mongoose';
import { ConsultationModel } from './consultation.model.js';
import { AstrologerModel, ReviewModel } from '../catalog/catalog.models.js';
import { TransactionModel, WalletLedgerModel } from '../commerce/commerce.models.js';
import { credit, debit, withTransaction } from '../commerce/wallet.service.js';
import { BirthProfileModel } from '../birth-profiles/birth-profile.model.js';
import { nextCode } from '../users/counter.model.js';
import { UserModel } from '../users/user.model.js';
import { AppError } from '../../shared/errors/AppError.js';

type Ctx = { tenantId: Types.ObjectId; userId: string };

export async function book(ctx: Ctx, input: {
  astrologerId: string; type: 'chat' | 'audio' | 'video'; mode: 'instant' | 'scheduled';
  scheduledAt?: Date; durationMinutes: number; birthProfileIds?: string[]; notes?: string; idempotencyKey: string;
}) {
  const astrologer = await AstrologerModel.findOne({ _id: input.astrologerId, tenantId: ctx.tenantId, status: 'approved' });
  if (!astrologer) throw AppError.notFound('Astrologer not available');
  if (!astrologer.availability?.[input.type]) throw AppError.badRequest(`${input.type} consultations are not offered by this astrologer`);
  if (input.mode === 'instant' && !astrologer.isOnline) throw AppError.badRequest('Astrologer is offline. Please schedule instead.');
  if (input.mode === 'scheduled' && (!input.scheduledAt || input.scheduledAt.getTime() < Date.now() + 15 * 60_000)) {
    throw AppError.badRequest('Choose a time at least 15 minutes from now');
  }

  // Price is always computed on the server.
  const rate = astrologer.rates?.[input.type] ?? 0;
  const amountMinor = rate * input.durationMinutes;
  if (amountMinor <= 0) throw AppError.badRequest('This consultation type has no price configured');

  const existing = await TransactionModel.findOne({ tenantId: ctx.tenantId, idempotencyKey: input.idempotencyKey });
  if (existing) return ConsultationModel.findById(existing.consultationId).lean();

  const birthProfileIds = [...new Set(input.birthProfileIds ?? [])];
  const found = birthProfileIds.length ? await BirthProfileModel.countDocuments({ _id: { $in: birthProfileIds }, tenantId: ctx.tenantId, userId: ctx.userId, deletedAt: null }) : 0;
  if (found !== birthProfileIds.length) throw AppError.badRequest('One of the people you want to share is no longer saved. Reload the page and choose again.');

  return withTransaction(async (session) => {
    const code = await nextCode(ctx.tenantId, 'consultations', 'CON');
    const [consultation] = await ConsultationModel.create([{
      tenantId: ctx.tenantId, code, customerId: ctx.userId, astrologerId: astrologer._id,
      birthProfileIds, type: input.type, mode: input.mode, scheduledAt: input.scheduledAt,
      durationMinutes: input.durationMinutes, ratePerMinuteMinor: rate, amountMinor, currency: astrologer.currency,
      status: 'confirmed', paymentStatus: 'paid', notes: input.notes,
    }], { session });

    await debit({
      tenantId: ctx.tenantId, userId: ctx.userId, amountMinor, category: 'consultation', session,
      reference: { type: 'consultation', id: String(consultation._id) },
      description: `${input.type} consultation with ${astrologer.displayName} (${input.durationMinutes} min)`,
      idempotencyKey: `consult:${input.idempotencyKey}`,
    });

    const [txn] = await TransactionModel.create([{
      tenantId: ctx.tenantId, code: await nextCode(ctx.tenantId, 'transactions', 'TXN'), userId: ctx.userId,
      astrologerId: astrologer._id, consultationId: consultation._id, type: 'consultation_payment',
      grossMinor: amountMinor, netMinor: amountMinor, currency: astrologer.currency, provider: 'wallet', method: 'wallet',
      status: 'successful', idempotencyKey: input.idempotencyKey,
    }], { session });
    consultation.transactionId = txn._id;
    await consultation.save({ session });
    return consultation.toObject();
  });
}

/** Customer cancellation before the session starts: full refund to wallet (default policy). */
export async function cancel(ctx: Ctx, id: string, reason?: string) {
  return withTransaction(async (session) => {
    const c = await ConsultationModel.findOne({ _id: id, tenantId: ctx.tenantId, customerId: ctx.userId }).session(session);
    if (!c) throw AppError.notFound('Consultation not found');
    if (!['requested', 'confirmed'].includes(c.status)) throw AppError.badRequest('This consultation can no longer be cancelled');

    c.status = 'cancelled';
    c.cancellationReason = reason ?? 'Cancelled by customer';
    if (c.paymentStatus === 'paid') {
      // Refund each part to the balance it came from (bonus stays bonus, cash stays cash).
      const debits = await WalletLedgerModel.find(
        { tenantId: ctx.tenantId, userId: ctx.userId, direction: 'debit', referenceType: 'consultation', referenceId: String(c._id) },
        { amountMinor: 1, balanceType: 1 },
      ).session(session).lean();
      for (const d of debits) {
        await credit({
          tenantId: ctx.tenantId, userId: ctx.userId, amountMinor: d.amountMinor, category: 'refund', balanceType: d.balanceType, session,
          reference: { type: 'consultation', id: String(c._id) }, description: `Refund for cancelled consultation ${c.code}`,
          idempotencyKey: `cancel:${c._id}`,
        });
      }
      c.paymentStatus = 'refunded';
      await TransactionModel.updateOne({ _id: c.transactionId }, { $set: { status: 'refunded' } }, { session });
    }
    await c.save({ session });
    return c.toObject();
  });
}

export async function review(ctx: Ctx, id: string, rating: number, comment?: string) {
  const c = await ConsultationModel.findOne({ _id: id, tenantId: ctx.tenantId, customerId: ctx.userId, status: 'completed' });
  if (!c) throw AppError.badRequest('Only completed consultations can be reviewed');
  if (await ReviewModel.exists({ tenantId: ctx.tenantId, consultationId: c._id })) throw AppError.badRequest('You have already reviewed this consultation');
  const user = await UserModel.findById(ctx.userId, { name: 1 }).lean();
  const r = await ReviewModel.create({
    tenantId: ctx.tenantId, consultationId: c._id, astrologerId: c.astrologerId, customerId: ctx.userId,
    customerName: user?.name?.split(' ')[0], rating, comment,
  });
  // Recompute the rating from published reviews.
  const [agg] = await ReviewModel.aggregate([
    { $match: { tenantId: ctx.tenantId, astrologerId: c.astrologerId, status: 'published' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } },
  ]);
  if (agg) await AstrologerModel.updateOne({ _id: c.astrologerId }, { $set: { rating: Math.round(agg.avg * 10) / 10, reviewCount: agg.n } });
  return r.toObject();
}
