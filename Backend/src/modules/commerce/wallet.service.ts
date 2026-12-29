import mongoose, { type ClientSession, type Types } from 'mongoose';
import { WalletAccountModel, WalletLedgerModel } from './commerce.models.js';
import { AppError } from '../../shared/errors/AppError.js';

type Ref = { type: string; id: string };
type Category = 'recharge' | 'consultation' | 'refund' | 'bonus' | 'adjustment' | 'reversal';

export async function getOrCreateWallet(tenantId: Types.ObjectId, userId: Types.ObjectId | string, currency = 'INR', session?: ClientSession) {
  return WalletAccountModel.findOneAndUpdate(
    { tenantId, userId, currency },
    { $setOnInsert: { tenantId, userId, currency } },
    { upsert: true, returnDocument: 'after', session },
  );
}

/** Credits cash or bonus balance. Idempotent per (idempotencyKey, balanceType). */
export async function credit(params: {
  tenantId: Types.ObjectId; userId: Types.ObjectId | string; amountMinor: number; category: Category;
  balanceType?: 'cash' | 'bonus'; reference?: Ref; description?: string; idempotencyKey: string; session?: ClientSession;
}) {
  const { tenantId, userId, amountMinor, balanceType = 'cash', session } = params;
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) throw AppError.badRequest('Amount must be a positive integer');

  const existing = await WalletLedgerModel.findOne({ tenantId, idempotencyKey: params.idempotencyKey, balanceType }).session(session ?? null);
  if (existing) return existing;

  const wallet = await getOrCreateWallet(tenantId, userId, 'INR', session);
  const field = balanceType === 'cash' ? 'balanceMinor' : 'bonusMinor';
  const updated = await WalletAccountModel.findOneAndUpdate(
    { _id: wallet!._id, status: 'active' },
    { $inc: { [field]: amountMinor } },
    { returnDocument: 'after', session },
  );
  if (!updated) throw AppError.conflict('Wallet is not active');

  const [entry] = await WalletLedgerModel.create([{
    tenantId, walletId: updated._id, userId, direction: 'credit', category: params.category, balanceType,
    amountMinor, balanceAfterMinor: updated[field], currency: updated.currency,
    referenceType: params.reference?.type, referenceId: params.reference?.id,
    description: params.description, idempotencyKey: params.idempotencyKey,
  }], { session });
  return entry;
}

/**
 * Debits the wallet, spending bonus balance first, then cash.
 * Concurrency-safe: each $inc is conditional on sufficient balance, inside a transaction.
 */
export async function debit(params: {
  tenantId: Types.ObjectId; userId: Types.ObjectId | string; amountMinor: number; category: Category;
  reference?: Ref; description?: string; idempotencyKey: string; session: ClientSession;
  /** For something just paid for directly: the bonus is left alone. */
  cashOnly?: boolean;
}) {
  const { tenantId, userId, amountMinor, session } = params;
  if (!Number.isInteger(amountMinor) || amountMinor <= 0) throw AppError.badRequest('Amount must be a positive integer');

  const wallet = await getOrCreateWallet(tenantId, userId, 'INR', session);
  const bonusMinor = params.cashOnly ? 0 : wallet!.bonusMinor;
  if (wallet!.balanceMinor + bonusMinor < amountMinor) {
    throw new AppError(402, 'INSUFFICIENT_BALANCE', 'Insufficient wallet balance. Please recharge.');
  }
  const fromBonus = Math.min(bonusMinor, amountMinor);
  const fromCash = amountMinor - fromBonus;
  const entries = [];

  for (const [balanceType, amt] of [['bonus', fromBonus], ['cash', fromCash]] as const) {
    if (amt <= 0) continue;
    const field = balanceType === 'cash' ? 'balanceMinor' : 'bonusMinor';
    const updated = await WalletAccountModel.findOneAndUpdate(
      { _id: wallet!._id, status: 'active', [field]: { $gte: amt } },
      { $inc: { [field]: -amt } },
      { returnDocument: 'after', session },
    );
    if (!updated) throw new AppError(409, 'BALANCE_CHANGED', 'Wallet balance changed. Please try again.');
    const [entry] = await WalletLedgerModel.create([{
      tenantId, walletId: updated._id, userId, direction: 'debit', category: params.category, balanceType,
      amountMinor: amt, balanceAfterMinor: updated[field], currency: updated.currency,
      referenceType: params.reference?.type, referenceId: params.reference?.id,
      description: params.description, idempotencyKey: params.idempotencyKey,
    }], { session });
    entries.push(entry);
  }
  return { fromBonus, fromCash, entries };
}

export async function withTransaction<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => fn(session));
  } finally {
    await session.endSession();
  }
}
