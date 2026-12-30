import type { ClientSession, Types } from 'mongoose';
import { directPayment, sendCancelRefund, startCancelRefund } from '../commerce/refund.service.js';
import { currentTerms, refundNow, type CancellationTerms, type Refund } from './cancellation.js';
import { astrobotReady } from './astrobot.service.js';
import { ConsultationModel } from './consultation.model.js';
import { AstrologerModel, ReviewModel } from '../catalog/catalog.models.js';
import { TransactionModel, WalletLedgerModel } from '../commerce/commerce.models.js';
import { credit, debit, withTransaction } from '../commerce/wallet.service.js';
import { BirthProfileModel } from '../birth-profiles/birth-profile.model.js';
import { nextCode } from '../users/counter.model.js';
import { UserModel } from '../users/user.model.js';
import { AppError } from '../../shared/errors/AppError.js';

type Ctx = { tenantId: Types.ObjectId; userId: string };

export interface BookingInput {
  astrologerId: string; type: 'chat' | 'audio' | 'video'; mode: 'instant' | 'scheduled';
  scheduledAt?: Date; durationMinutes: number; birthProfileIds?: string[]; notes?: string; idempotencyKey: string;
  /** Already paid for directly, at this price. */
  paid?: { rateMinor: number };
  /** The customer's free chat. Always a chat, never a call; it ends after a number of messages. */
  free?: boolean;
  /** Leaves out people who were deleted since, instead of refusing. */
  dropMissingPeople?: boolean;
}

/** The price is per person whose details are shared. A session without any costs the same as with one. */
export const payingFor = (people: number) => Math.max(1, people);

/** The free messages have to be used within this time. The limit customers notice is the number of messages. */
const FREE_WINDOW_MINUTES = 60;
const FREE_CHATS = 10; // the website shows the same number (FREE_CHATS in lib/format)
/** Each customer has the free chat once with AstroBot, and once with one human astrologer. */
const usedField = (ai?: boolean | null) => (ai ? 'aiFreeUsedAt' : 'freeChatUsedAt');

/** How many free messages the customer has with this astrologer. 0 unless the astrologer is OK with free chats, or when they were used. */
export async function freeChats(ctx: Ctx, astrologerId: string) {
  const a = await AstrologerModel.findOne({ _id: astrologerId, tenantId: ctx.tenantId, status: 'approved', freeChat: true, 'availability.chat': true, 'rates.chat': { $gt: 0 } }, { isAi: 1 }).lean();
  if (!a || (a.isAi && !astrobotReady())) return 0;
  return (await UserModel.exists({ _id: ctx.userId, tenantId: ctx.tenantId, [usedField(a.isAi)]: null })) ? FREE_CHATS : 0;
}
const freeUsed = () => new AppError(409, 'FREE_USED', 'You have already used your free chats. You can book a paid session.');

/** Everything that is checked before money is taken. The price is always computed here, on the server. */
export async function quote(ctx: Ctx, input: Omit<BookingInput, 'idempotencyKey'>) {
  const astrologer = await AstrologerModel.findOne({ _id: input.astrologerId, tenantId: ctx.tenantId, status: 'approved' });
  if (!astrologer) throw AppError.notFound('Astrologer not available');
  if (!astrologer.availability?.[input.type]) throw AppError.badRequest(`${input.type} consultations are not offered by this astrologer`);
  if (astrologer.isAi && (input.type !== 'chat' || !astrobotReady())) throw AppError.badRequest('This AI astrologer is not available right now. Please choose another astrologer.');
  if (input.mode === 'instant' && !astrologer.isOnline) throw AppError.badRequest('Astrologer is offline. Please schedule instead.');
  // Paying can take a few minutes, so a time that was fine before is still accepted afterwards.
  if (input.mode === 'scheduled' && (!input.scheduledAt || new Date(input.scheduledAt).getTime() < Date.now() + (input.paid ? 0 : 15 * 60_000))) {
    throw AppError.badRequest('Choose a time at least 15 minutes from now');
  }
  const rateMinor = input.paid?.rateMinor ?? astrologer.rates?.[input.type] ?? 0;
  if (rateMinor <= 0) throw AppError.badRequest('This consultation type has no price configured');

  const wanted = [...new Set(input.birthProfileIds ?? [])];
  const found = wanted.length ? (await BirthProfileModel.find({ _id: { $in: wanted }, tenantId: ctx.tenantId, userId: ctx.userId, deletedAt: null }, { _id: 1 }).lean()).map((p) => String(p._id)) : [];
  if (found.length !== wanted.length && !input.dropMissingPeople) throw AppError.badRequest('One of the people you want to share is no longer saved. Reload the page and choose again.');
  const peopleCount = payingFor(found.length);
  return { astrologer, rateMinor, peopleCount, amountMinor: rateMinor * input.durationMinutes * peopleCount, birthProfileIds: wanted.filter((id) => found.includes(id)) };
}

export async function book(ctx: Ctx, request: BookingInput) {
  let input = request;
  const existing = await TransactionModel.findOne({ tenantId: ctx.tenantId, idempotencyKey: input.idempotencyKey });
  if (existing) return ConsultationModel.findById(existing.consultationId).lean();
  const freeLeft = input.free ? await freeChats(ctx, input.astrologerId) : 0;
  if (input.free) {
    if (!freeLeft) throw freeUsed();
    input = { ...input, type: 'chat', durationMinutes: FREE_WINDOW_MINUTES, mode: 'instant', scheduledAt: undefined };
  }
  const { astrologer, rateMinor: rate, peopleCount, amountMinor: price, birthProfileIds } = await quote(ctx, input);
  const amountMinor = input.free ? 0 : price;
  const cancellationTerms = await currentTerms(ctx.tenantId, input.type, input.mode);

  return withTransaction(async (session) => {
    const twin = await TransactionModel.findOne({ tenantId: ctx.tenantId, idempotencyKey: input.idempotencyKey }).session(session); // the same request, sent twice at once
    if (twin) return ConsultationModel.findById(twin.consultationId).session(session).lean();
    // Taken inside the transaction, so two bookings at once can't both be free.
    if (input.free && !(await UserModel.updateOne({ _id: ctx.userId, tenantId: ctx.tenantId, [usedField(astrologer.isAi)]: null }, { $set: { [usedField(astrologer.isAi)]: new Date() } }, { session })).modifiedCount) throw freeUsed();
    const code = await nextCode(ctx.tenantId, 'consultations', 'CON');
    const [consultation] = await ConsultationModel.create([{
      tenantId: ctx.tenantId, code, customerId: ctx.userId, astrologerId: astrologer._id,
      birthProfileIds, type: input.type, mode: input.mode, scheduledAt: input.scheduledAt,
      durationMinutes: input.durationMinutes, ratePerMinuteMinor: rate, peopleCount, amountMinor, currency: astrologer.currency,
      status: 'confirmed', paymentStatus: 'paid', notes: input.notes, cancellationTerms, ...(astrologer.isAi ? { ai: true } : {}), ...(input.free ? { free: true, freeLeft } : {}),
    }], { session });

    if (amountMinor > 0) await debit({
      tenantId: ctx.tenantId, userId: ctx.userId, amountMinor, category: 'consultation', cashOnly: !!input.paid, session,
      reference: { type: 'consultation', id: String(consultation._id) },
      description: `${input.type} consultation with ${astrologer.displayName} (${input.durationMinutes} min${peopleCount > 1 ? `, ${peopleCount} people` : ''})`,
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

type Cancellable = { _id: Types.ObjectId; transactionId?: Types.ObjectId | null; status: string; paymentStatus: string; createdAt: Date; scheduledAt?: Date | null; astrologerSeenAt?: Date | null; cancellationTerms?: unknown };
function assertCancellable(c: Cancellable | null): asserts c is Cancellable {
  if (!c) throw AppError.notFound('Consultation not found');
  if (!['requested', 'confirmed'].includes(c.status)) throw AppError.badRequest('This consultation can no longer be cancelled');
}

/** What the customer paid for a booking, by the balance it came from, and what goes back when it is cancelled now. */
async function settle(ctx: Ctx, c: Cancellable, session?: ClientSession) {
  const debits = c.paymentStatus !== 'paid' ? [] : await WalletLedgerModel.find(
    { tenantId: ctx.tenantId, userId: ctx.userId, direction: 'debit', referenceType: 'consultation', referenceId: String(c._id) }, { amountMinor: 1, balanceType: 1 },
  ).session(session ?? null).lean();
  const sum = (type: string) => debits.filter((d) => d.balanceType === type).reduce((n, d) => n + d.amountMinor, 0);
  const [bonus, cash] = [sum('bonus'), sum('cash')];
  const refund = refundNow(c as Cancellable & { cancellationTerms?: CancellationTerms }, bonus + cash);
  // Bonus stays bonus and cash stays cash. What is kept comes from the bonus first, as with every payment.
  const keptFromBonus = Math.min(bonus, refund.paidMinor - refund.refundMinor);
  const bonusBack = bonus - keptFromBonus;
  return { refund, parts: [['bonus', bonusBack], ['cash', refund.refundMinor - bonusBack]] as const };
}

/** `payBack`: the provider the refund can go back to, when the booking was paid directly. */
export async function cancelQuote(ctx: Ctx, id: string): Promise<Refund & { payBack?: 'razorpay' | 'stripe' }> {
  const c = await ConsultationModel.findOne({ _id: id, tenantId: ctx.tenantId, customerId: ctx.userId }).lean();
  assertCancellable(c);
  const { refund } = await settle(ctx, c);
  return { ...refund, payBack: (await directPayment(ctx.tenantId, ctx.userId, c.transactionId, refund.refundMinor))?.provider };
}

/** Customer cancellation before the session starts. The refund, less the charge the booking's terms allow, goes to the wallet or back to a direct payment. */
export async function cancel(ctx: Ctx, id: string, input: { reason?: string; expectedRefundMinor?: number; to?: 'wallet' | 'original_method' } = {}) {
  const { reason, expectedRefundMinor, to = 'wallet' } = input;
  const done = await withTransaction(async (session) => {
    const c = await ConsultationModel.findOne({ _id: id, tenantId: ctx.tenantId, customerId: ctx.userId }).session(session);
    assertCancellable(c);
    const { refund, parts } = await settle(ctx, c, session);
    // The free time can run out while the customer is reading.
    if (expectedRefundMinor !== undefined && refund.refundMinor < expectedRefundMinor) throw new AppError(409, 'REFUND_CHANGED', 'The refund has changed. Check the new amount and confirm again.');
    const payment = to === 'original_method' ? await directPayment(ctx.tenantId, ctx.userId, c.transactionId, refund.refundMinor) : null;
    if (to === 'original_method' && !payment) throw new AppError(409, 'REFUND_CHANGED', 'This refund can’t go back to your payment method now. You can have it in your wallet.');

    const kept = refund.paidMinor - refund.refundMinor;
    c.status = 'cancelled';
    c.cancellationReason = reason ?? 'Cancelled by customer';
    if (c.free) await UserModel.updateOne({ _id: ctx.userId, tenantId: ctx.tenantId }, { $unset: { [usedField(c.ai)]: 1 } }, { session }); // it never started, so it can be used later
    if (c.paymentStatus === 'paid') {
      for (const [balanceType, amountMinor] of parts) {
        if (amountMinor > 0) await credit({
          tenantId: ctx.tenantId, userId: ctx.userId, amountMinor, category: 'refund', balanceType, session,
          reference: { type: 'consultation', id: String(c._id) }, description: `Refund for cancelled consultation ${c.code}${kept ? ' (less cancellation charge)' : ''}`,
          idempotencyKey: `cancel:${c._id}`,
        });
      }
      // Through the wallet, so that both records stay complete.
      const refundId = payment && await startCancelRefund({ tenantId: ctx.tenantId, userId: ctx.userId, consultationId: c._id, consultationCode: c.code, transactionId: payment.transactionId, amountMinor: refund.refundMinor }, session);
      c.refund = { ...refund, destination: to, ...(refundId ? { refundId } : {}) };
      c.paymentStatus = kept ? 'partially_refunded' : 'refunded';
      await TransactionModel.updateOne({ _id: c.transactionId }, { $set: { status: c.paymentStatus } }, { session });
    }
    await c.save({ session });
    return c.toObject();
  });
  if (!done.refund?.refundId) return done;
  await sendCancelRefund(done.refund.refundId);
  return (await ConsultationModel.findById(done._id).lean())!;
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
