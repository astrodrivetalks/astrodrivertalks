import type { Request } from 'express';
import type { Types } from 'mongoose';
import { AppError } from '../../shared/errors/AppError.js';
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
async function refunded(transactionId: Types.ObjectId, except: ('rejected' | 'failed' | 'requested' | 'under_review' | 'approved' | 'processing')[]) {
  const rows = await RefundModel.find({ transactionId, destination: 'original_method', status: { $nin: except } }, { amountMinor: 1 }).lean();
  return rows.reduce((sum, r) => sum + r.amountMinor, 0);
}

/** Runs when an admin saves a refund. Completing one to the original method first takes the money out of the wallet, then has the provider send it back. */
export async function saveRefund(data: Record<string, unknown>, req: Request): Promise<Record<string, unknown>> {
  const saved = { ...data, reviewedBy: req.auth!.userId };
  const refund = await RefundModel.findOne({ _id: req.params.id, tenantId: req.tenant!.id }).lean();
  if (!refund || refund.destination !== 'original_method' || !data.status || data.status === refund.status) return saved;
  if (['completed', 'failed'].includes(refund.status)) throw AppError.conflict('This refund is finished. Create a new one instead.');
  const key = `refund-${refund._id}`;
  const taken = await WalletLedgerModel.exists({ tenantId: refund.tenantId, idempotencyKey: key });
  if (data.status !== 'completed') {
    if (taken) throw AppError.conflict('The money is already on its way. Set the status to Completed to check it again.');
    if (data.status === 'processing' || data.status === 'failed') throw AppError.badRequest('This status is set by the refund itself. Choose Completed to send the money.');
    return saved;
  }

  const txn = await TransactionModel.findOne({ _id: refund.transactionId, tenantId: refund.tenantId }).lean();
  if (!txn?.paymentRef) throw AppError.badRequest('This refund has no Razorpay or Stripe payment to send back.');
  const environment = (txn.environment ?? 'sandbox') as Environment;
  const g = gateway(txn.provider!);
  if (!g.ready(environment)) throw AppError.badRequest(`Set ${g.settings(environment)} in the backend’s settings first.`);

  await withTransaction(async (session) => {
    if (await WalletLedgerModel.exists({ tenantId: refund.tenantId, idempotencyKey: key }).session(session)) return; // tried before, without a clear answer
    const wallet = await WalletAccountModel.findOneAndUpdate(
      { tenantId: refund.tenantId, userId: refund.userId, currency: 'INR', balanceMinor: { $gte: refund.amountMinor } }, { $inc: { balanceMinor: -refund.amountMinor } }, { returnDocument: 'after', session },
    );
    if (!wallet) throw AppError.conflict(`The customer’s wallet has less than ${rupees(refund.amountMinor)} in cash: the money was already spent.`);
    await WalletLedgerModel.create([{
      tenantId: refund.tenantId, walletId: wallet._id, userId: refund.userId!, direction: 'debit', category: 'refund', balanceType: 'cash', amountMinor: refund.amountMinor, balanceAfterMinor: wallet.balanceMinor,
      currency: 'INR', referenceType: 'refund', referenceId: String(refund._id), description: `Refund ${refund.code} to your payment method`, idempotencyKey: key,
    }], { session });
    await RefundModel.updateOne({ _id: refund._id }, { $set: { status: 'processing' } }, { session });
  });

  let providerRef: string;
  try { providerRef = await g.refund(environment, txn.paymentRef, refund.amountMinor, key); }
  catch (err) {
    // No clear answer: it stays "processing", and completing it again repeats the same refund, never a second one.
    if (!(err instanceof AppError) || err.code !== REFUSED) throw err;
    await withTransaction(async (session) => {
      await credit({ tenantId: refund.tenantId, userId: refund.userId!, amountMinor: refund.amountMinor, category: 'reversal', session, reference: { type: 'refund', id: String(refund._id) }, description: `Refund ${refund.code} failed, money returned to wallet`, idempotencyKey: `${key}-back` });
      await RefundModel.updateOne({ _id: refund._id }, { $set: { status: 'failed' } }, { session });
    });
    throw AppError.badRequest(`${err.message} The money is back in the customer’s wallet.`);
  }
  const total = refund.amountMinor + await refunded(txn._id, ['rejected', 'failed', 'requested', 'under_review', 'approved', 'processing']);
  await TransactionModel.updateOne({ _id: txn._id }, { $set: { status: total >= txn.netMinor ? 'refunded' : 'partially_refunded' } });
  return { ...saved, providerRef };
}
