import type { Types } from 'mongoose';
import { logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import { BirthProfileModel } from '../birth-profiles/birth-profile.model.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { TransactionModel } from '../commerce/commerce.models.js';
import { debit, withTransaction } from '../commerce/wallet.service.js';
import { nextCode } from '../users/counter.model.js';
import { ConsultationModel } from './consultation.model.js';
import { book, payingFor, type BookingInput } from './consultation.service.js';

/**
 * What a direct payment is for. The money goes through the wallet: once the provider confirms it, the wallet is credited
 * and the purchase is made from it at once. If that is no longer possible, the customer simply keeps the money there.
 */
export type Purchase =
  | { kind: 'booking'; input: Omit<BookingInput, 'idempotencyKey' | 'paid'>; rateMinor: number }
  | { kind: 'more'; consultationId: string; minutes: number; rateMinor: number };
type Ctx = { tenantId: Types.ObjectId; userId: string };

const isFree = { $gt: ['$freeLeft', null] }; // the field is there

/** After a session ended, the customer can pay to continue it for this long. */
const CONTINUE_MS = 60 * 60_000;

const own = async (ctx: Ctx, id: string) => {
  const c = await ConsultationModel.findOne({ _id: id, tenantId: ctx.tenantId, customerId: ctx.userId }).lean();
  if (!c) throw AppError.notFound('Consultation not found');
  return c;
};
type Consultation = Awaited<ReturnType<typeof own>>;
const running = (c: Consultation) => c.status === 'in_progress' && !!c.endsAt && c.endsAt.getTime() > Date.now();

const peopleOf = (c: Consultation) => (c.birthProfileIds?.length ? c.birthProfileIds : c.birthProfileId ? [c.birthProfileId] : []);

export interface MorePrice { rateMinor: number; people: number }
/** The price of a minute more, per person, and for how many. Null when it can't be bought now. A running session keeps what it was booked at. */
export async function moreRate(c: Consultation): Promise<MorePrice | null> {
  if (running(c)) return { rateMinor: c.ratePerMinuteMinor, people: c.peopleCount ?? 1 };
  const endedAt = c.status === 'completed' ? c.endedAt : c.status === 'in_progress' ? c.endsAt : null;
  if (!endedAt || Date.now() - endedAt.getTime() > CONTINUE_MS) return null;
  const a = await AstrologerModel.findOne({ _id: c.astrologerId, tenantId: c.tenantId, status: 'approved', isOnline: true }, { rates: 1, availability: 1 }).lean();
  const rateMinor = a?.availability?.[c.type] && a.rates?.[c.type];
  if (!rateMinor) return null;
  const people = peopleOf(c);
  return { rateMinor, people: payingFor(people.length ? await BirthProfileModel.countDocuments({ _id: { $in: people }, tenantId: c.tenantId, userId: c.customerId, deletedAt: null }) : 0) };
}

/** Paying ends the free messages, so nobody pays while some are left. */
function assertFreeUsed(c: Consultation) {
  if (running(c) && c.freeLeft) throw AppError.conflict(`You still have ${c.freeLeft} free chats. You can pay when they are used.`);
}

export async function quoteMore(ctx: Ctx, id: string, minutes: number) {
  const c = await own(ctx, id);
  assertFreeUsed(c);
  const price = await moreRate(c);
  if (!price) throw AppError.conflict('More time can’t be added now. Book a new session instead.');
  return { rateMinor: price.rateMinor, amountMinor: price.rateMinor * price.people * minutes };
}

/** Adds time to a running session. When it has ended, books a new one with the same details, whose time starts when both are there. */
export async function buyMore(ctx: Ctx, input: { consultationId: string; minutes: number; idempotencyKey: string; paid?: { rateMinor: number } }): Promise<{ consultationId: string }> {
  const { minutes, idempotencyKey } = input;
  const before = await TransactionModel.findOne({ tenantId: ctx.tenantId, idempotencyKey }).lean();
  if (before) return { consultationId: String(before.consultationId) };
  const c = await own(ctx, input.consultationId);
  if (!input.paid) assertFreeUsed(c);
  const extended = running(c) && await withTransaction(async (session) => {
    if (await TransactionModel.exists({ tenantId: ctx.tenantId, idempotencyKey }).session(session)) return true; // the same request, sent twice at once
    const amountMinor = c.ratePerMinuteMinor * (c.peopleCount ?? 1) * minutes;
    const updated = await ConsultationModel.findOneAndUpdate(
      { _id: c._id, status: 'in_progress', endsAt: { $gt: new Date() } },
      // After the free messages the paid time starts now: what was left of the free hour isn't added to it.
      [{ $set: {
        endsAt: { $add: [{ $cond: [isFree, new Date(), '$endsAt'] }, minutes * 60_000] },
        durationMinutes: { $add: [{ $cond: [isFree, 0, '$durationMinutes'] }, minutes] }, amountMinor: { $add: ['$amountMinor', amountMinor] },
      } }, { $unset: 'freeLeft' }],
      { returnDocument: 'after', session, updatePipeline: true },
    ).lean();
    if (!updated) return false; // the time ran out just now
    await debit({
      tenantId: ctx.tenantId, userId: ctx.userId, amountMinor, category: 'consultation', cashOnly: !!input.paid, session, reference: { type: 'consultation', id: String(c._id) },
      description: `${minutes} more minutes for ${c.code}`, idempotencyKey: `consult:${idempotencyKey}`,
    });
    await TransactionModel.create([{
      tenantId: ctx.tenantId, code: await nextCode(ctx.tenantId, 'transactions', 'TXN'), userId: ctx.userId, astrologerId: c.astrologerId, consultationId: c._id,
      type: 'consultation_payment', grossMinor: amountMinor, netMinor: amountMinor, currency: c.currency, provider: 'wallet', method: 'wallet', status: 'successful', idempotencyKey,
    }], { session });
    return true;
  });
  if (extended) return { consultationId: String(c._id) };

  if (!(await moreRate((await own(ctx, String(c._id)))))) throw AppError.conflict('The session has ended and the astrologer is not available now.');
  const next = await book(ctx, {
    astrologerId: String(c.astrologerId), type: c.type, mode: 'instant', durationMinutes: minutes, notes: c.notes ?? undefined, idempotencyKey, paid: input.paid,
    birthProfileIds: peopleOf(c).map(String), dropMissingPeople: true,
  });
  return { consultationId: String(next!._id) };
}

type PaidTransaction = { _id: Types.ObjectId; tenantId: Types.ObjectId; userId?: Types.ObjectId | null; purchase?: unknown; purchaseStatus?: string | null; purchaseError?: string | null; consultationId?: Types.ObjectId | null };
export interface Purchased { consultationId?: string; purchaseError?: string }

/** Makes the purchase a payment was for, exactly once however many times the payment is reported. */
export async function fulfil(txn: PaidTransaction): Promise<Purchased> {
  const p = txn.purchase as Purchase | undefined;
  if (!p) return {};
  if (txn.purchaseStatus === 'done') return { consultationId: String(txn.consultationId) };
  if (txn.purchaseStatus === 'failed') return { purchaseError: txn.purchaseError ?? undefined };
  const ctx = { tenantId: txn.tenantId, userId: String(txn.userId) };
  const idempotencyKey = `direct:${txn._id}`;
  const paid = { rateMinor: p.rateMinor };
  const make = async () => (p.kind === 'more'
    ? (await buyMore(ctx, { consultationId: p.consultationId, minutes: p.minutes, idempotencyKey, paid })).consultationId
    : String((await book(ctx, { ...p.input, idempotencyKey, paid }))!._id));
  try {
    const consultationId = await make().catch((err: { code?: unknown }) => { if (err.code === 11000) return make(); throw err; }); // made at the same moment by another report
    await TransactionModel.updateOne({ _id: txn._id }, { $set: { consultationId, purchaseStatus: 'done' }, $unset: { purchaseError: 1 } });
    return { consultationId };
  } catch (err) {
    if (!(err instanceof AppError)) throw err; // a fault, not a decision: it stays pending and is tried again
    logger.warn({ transaction: String(txn._id), reason: err.message }, 'Paid, but the session could not be booked');
    const purchaseError = `${err.message.replace(/\.?$/, '.')} Your payment is safe in your wallet.`;
    const now = await TransactionModel.findOneAndUpdate({ _id: txn._id, purchaseStatus: 'pending' }, { $set: { purchaseStatus: 'failed', purchaseError } }, { returnDocument: 'after' }).lean()
      ?? await TransactionModel.findById(txn._id).lean();
    return now?.purchaseStatus === 'done' ? { consultationId: String(now.consultationId) } : { purchaseError };
  }
}
