import type { Request } from 'express';
import type { ClientSession, Types } from 'mongoose';
import { logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import { ConsultationModel } from '../consultations/consultation.model.js';
import { nextCode } from '../users/counter.model.js';
import { RefundModel, TransactionModel, WalletAccountModel, WalletLedgerModel } from './commerce.models.js';
import { REFUSED, type Environment, type Provider } from './gateway.js';
import { gateway, supportsRefunds } from './provider.service.js';
import { credit, withTransaction } from './wallet.service.js';

const rupees = (minor: number) => `₹${(minor / 100).toLocaleString('en-IN')}`;

/** A new refund. One to the original method names the wallet recharge whose payment is sent back. */
export async function checkNewRefund({ transactionCode, ...data }: Record<string, unknown>, req: Request): Promise<Record<string, unknown>> {
  const fail = (field: string, message: string) => AppError.badRequest(message, { [field]: [message] });
  const toSource = data.destination === 'original_method';
  if (!transactionCode && !data.transactionId) {
    if (toSource) throw fail('transactionCode', 'Enter the code of the wallet recharge to send back, e.g. TXN000123.');
    return data;
  }
  const by = transactionCode ? { code: String(transactionCode).trim().toUpperCase() } : { _id: String(data.transactionId) };
  const txn = await TransactionModel.findOne({ ...by, tenantId: req.tenant!.id, userId: String(data.userId) }).lean();
  if (!txn) throw fail('transactionCode', 'This customer has no transaction with this code.');
  if (toSource) {
    if (txn.type !== 'wallet_recharge' || !txn.paymentRef || !['successful', 'partially_refunded'].includes(txn.status)) throw fail('transactionCode', 'Only a wallet recharge paid with Razorpay or Stripe can be sent back.');
    if (!(await supportsRefunds(req.tenant!.id, txn.provider as Provider))) throw fail('destination', 'Refunds are switched off for this payment provider.');
    const left = txn.netMinor - await refunded(txn._id, ['rejected', 'failed']);
    if (Number(data.amountMinor) > left) throw fail('amountMinor', `At most ${rupees(left)} of this payment can be refunded.`);
  }
  return { ...data, transactionId: txn._id };
}

/** The total of a payment's refunds to the original method, except those with these statuses. */
async function refunded(transactionId: Types.ObjectId, except: ('rejected' | 'failed' | 'requested' | 'under_review' | 'approved' | 'processing')[], besides?: Types.ObjectId) {
  const rows = await RefundModel.find({ transactionId, destination: 'original_method', status: { $nin: except }, ...(besides ? { _id: { $ne: besides } } : {}) }, { amountMinor: 1 }).lean();
  return rows.reduce((sum, r) => sum + r.amountMinor, 0);
}

/** Runs when an admin saves a refund. Completing one to the original method first takes the money out of the wallet, then has the provider send it back. */
export async function saveRefund(data: Record<string, unknown>, req: Request): Promise<Record<string, unknown>> {
  const saved = { ...data, reviewedBy: req.auth!.userId };
  const refund = await RefundModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id }).lean();
  if (!refund || refund.destination !== 'original_method' || !data.status || data.status === refund.status) return saved;
  if (['completed', 'failed'].includes(refund.status)) throw AppError.conflict('This refund is finished. Create a new one instead.');
  const taken = await WalletLedgerModel.exists({ tenantId: refund.tenantId, idempotencyKey: keyOf(refund) });
  if (data.status !== 'completed') {
    if (taken) throw AppError.conflict('The money is already on its way. Set the status to Completed to check it again.');
    if (data.status === 'processing' || data.status === 'failed') throw AppError.badRequest('This status is set by the refund itself. Choose Completed to send the money.');
    return saved;
  }

  return { ...saved, providerRef: await sendBack(refund) };
}

type Refund = { _id: Types.ObjectId; tenantId: Types.ObjectId; userId?: Types.ObjectId | null; transactionId?: Types.ObjectId | null; code: string; amountMinor: number };
const keyOf = (refund: { _id: Types.ObjectId }) => `refund-${refund._id}`;

/** Takes the money out of the wallet, once, before it is sent back. */
async function takeFromWallet(refund: Refund, session: ClientSession) {
  const idempotencyKey = keyOf(refund);
  if (await WalletLedgerModel.exists({ tenantId: refund.tenantId, idempotencyKey }).session(session)) return; // tried before, without a clear answer
  const wallet = await WalletAccountModel.findOneAndUpdate(
    { tenantId: refund.tenantId, userId: refund.userId, currency: 'INR', balanceMinor: { $gte: refund.amountMinor } }, { $inc: { balanceMinor: -refund.amountMinor } }, { returnDocument: 'after', session },
  );
  if (!wallet) throw AppError.conflict(`The customer’s wallet has less than ${rupees(refund.amountMinor)} in cash: the money was already spent.`);
  await WalletLedgerModel.create([{
    tenantId: refund.tenantId, walletId: wallet._id, userId: refund.userId!, direction: 'debit', category: 'refund', balanceType: 'cash', amountMinor: refund.amountMinor, balanceAfterMinor: wallet.balanceMinor,
    currency: 'INR', referenceType: 'refund', referenceId: String(refund._id), description: `Refund ${refund.code} to your payment method`, idempotencyKey,
  }], { session });
  await RefundModel.updateOne({ _id: refund._id }, { $set: { status: 'processing' } }, { session });
}

/** Sends a refund back through its provider and returns the provider's reference. Safe to repeat: the money moves once. */
async function sendBack(refund: Refund): Promise<string> {
  const txn = await TransactionModel.findOne({ _id: refund.transactionId, tenantId: refund.tenantId }).lean();
  if (!txn?.paymentRef) throw AppError.badRequest('This refund has no Razorpay or Stripe payment to send back.');
  const environment = (txn.environment ?? 'sandbox') as Environment;
  const g = gateway(txn.provider!);
  if (!g.ready(environment)) throw AppError.badRequest(`Set ${g.settings(environment)} in the backend’s settings first.`);

  await withTransaction((session) => takeFromWallet(refund, session));

  let providerRef: string;
  try { providerRef = await g.refund(environment, txn.paymentRef, refund.amountMinor, keyOf(refund)); }
  catch (err) {
    // No clear answer: it stays "processing", and completing it again repeats the same refund, never a second one.
    if (!(err instanceof AppError) || err.code !== REFUSED) throw err;
    await withTransaction(async (session) => {
      await credit({ tenantId: refund.tenantId, userId: refund.userId!, amountMinor: refund.amountMinor, category: 'reversal', session, reference: { type: 'refund', id: String(refund._id) }, description: `Refund ${refund.code} failed, money returned to wallet`, idempotencyKey: `${keyOf(refund)}-back` });
      await RefundModel.updateOne({ _id: refund._id }, { $set: { status: 'failed' } }, { session });
      // The customer sees on the cancelled booking where the money is.
      await ConsultationModel.updateOne({ tenantId: refund.tenantId, 'refund.refundId': refund._id }, { $set: { 'refund.destination': 'wallet', 'refund.returned': true } }, { session });
    });
    throw new AppError(400, REFUSED, `${err.message} The money is back in the customer’s wallet.`);
  }
  const total = refund.amountMinor + await refunded(txn._id, ['rejected', 'failed', 'requested', 'under_review', 'approved', 'processing'], refund._id);
  await TransactionModel.updateOne({ _id: txn._id }, { $set: { status: total >= txn.netMinor ? 'refunded' : 'partially_refunded' } });
  return providerRef;
}

/** The provider payment a booking was paid with directly, if this much of it can be sent back. */
export async function directPayment(tenantId: Types.ObjectId, userId: string, bookingTransactionId: Types.ObjectId | null | undefined, amountMinor: number) {
  if (!bookingTransactionId || amountMinor < 100) return null; // Razorpay sends back ₹1 or more
  const booking = await TransactionModel.findOne({ _id: bookingTransactionId, tenantId }, { idempotencyKey: 1 }).lean();
  const paymentId = booking?.idempotencyKey?.match(/^direct:([0-9a-f]{24})$/)?.[1]; // see fulfil() in purchase.service.ts
  if (!paymentId) return null;
  const txn = await TransactionModel.findOne({ _id: paymentId, tenantId, userId, type: 'wallet_recharge', status: { $in: ['successful', 'partially_refunded'] }, provider: { $in: ['razorpay', 'stripe'] }, paymentRef: { $type: 'string' } }).lean();
  if (!txn || !gateway(txn.provider!).ready((txn.environment ?? 'sandbox') as Environment) || !(await supportsRefunds(tenantId, txn.provider as Provider))) return null;
  return txn.netMinor - await refunded(txn._id, ['rejected', 'failed']) >= amountMinor ? { transactionId: txn._id, provider: txn.provider as Provider } : null;
}

/** Records the refund of a cancelled booking and sets its money aside, with the cancellation. sendCancelRefund() sends it afterwards. */
export async function startCancelRefund(input: { tenantId: Types.ObjectId; userId: string; consultationId: Types.ObjectId; consultationCode: string; transactionId: Types.ObjectId; amountMinor: number }, session: ClientSession) {
  const { consultationCode, ...data } = input;
  const [refund] = await RefundModel.create([{ ...data, code: await nextCode(input.tenantId, 'refunds', 'RFD'), destination: 'original_method', status: 'approved', notes: `${consultationCode} cancelled by the customer` }], { session });
  await takeFromWallet(refund, session);
  return refund._id;
}

/** Without a clear answer the refund stays "processing": an admin completes it in Admin → Refunds. */
export async function sendCancelRefund(refundId: Types.ObjectId) {
  try {
    const providerRef = await sendBack((await RefundModel.findById(refundId).lean())!);
    await RefundModel.updateOne({ _id: refundId }, { $set: { status: 'completed', providerRef } });
  } catch (err) { logger.warn({ err, refund: String(refundId) }, 'A cancellation refund was not sent'); }
}
