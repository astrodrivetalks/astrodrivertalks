import crypto from 'node:crypto';
import type { Types } from 'mongoose';
import { logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import { PromoCodeModel } from '../growth/growth.models.js';
import { fulfil, type Purchase } from '../consultations/purchase.service.js';
import { nextCode } from '../users/counter.model.js';
import { TransactionModel } from './commerce.models.js';
import type { Checkout, Environment, Paid, Provider } from './gateway.js';
import { gateway, payments } from './provider.service.js';
import { validCheckout } from './razorpay.js';
import { credit, getOrCreateWallet, withTransaction } from './wallet.service.js';

interface Ctx { tenantId: Types.ObjectId; userId: string }
const RECENT_MS = 2 * 24 * 60 * 60_000;

const findRecharge = (ctx: Ctx, by: object) => TransactionModel.findOne({ tenantId: ctx.tenantId, userId: ctx.userId, type: 'wallet_recharge', ...by }).lean();
type Recharge = NonNullable<Awaited<ReturnType<typeof findRecharge>>>;
/** Transactions keep the environment they were made in, so a test payment is never looked up with live keys. */
const envOf = (t: Recharge) => (t.environment ?? 'sandbox') as Environment;

/** The amount of a payment that was already started with this key. It is not checked again: it may have been paid. */
export const startedAmount = async (ctx: Ctx, key: string) => (await findRecharge(ctx, { idempotencyKey: key }))?.netMinor;

/** Starts a recharge. The wallet is credited only after the provider confirms the payment. */
export async function start(ctx: Ctx, input: { amountMinor: number; bonusMinor: number; promoCode?: string; key: string; provider?: Provider; returnTo: string; purchase?: Purchase }) {
  const { state, options } = await payments(ctx.tenantId);
  if (state === 'off') throw new AppError(503, 'PAYMENTS_NOT_CONFIGURED', 'Adding money is not available now. Please contact support.');
  const option = input.provider ? options.find((o) => o.provider === input.provider) : options[0];
  if (state === 'on' && !option) throw AppError.badRequest('This payment option is not available. Reload the page and choose again.');

  let checkout: Checkout | null | undefined;
  let txn = await findRecharge(ctx, { idempotencyKey: input.key });
  if (!txn) {
    const wallet = await getOrCreateWallet(ctx.tenantId, ctx.userId);
    if (wallet!.status !== 'active') throw AppError.conflict('Wallet is not active');
    const code = await nextCode(ctx.tenantId, 'transactions', 'TXN');
    let provider: object = { provider: 'demo', providerRef: `demo_${crypto.randomBytes(6).toString('hex')}` };
    if (option) {
      const opened = await gateway(option.provider).open(option.environment, { ...input, code, methods: option.methods });
      checkout = opened.checkout;
      provider = { provider: option.provider, environment: option.environment, providerRef: opened.ref };
    }
    try {
      txn = (await TransactionModel.create({
        tenantId: ctx.tenantId, code, userId: ctx.userId, type: 'wallet_recharge', grossMinor: input.amountMinor, netMinor: input.amountMinor, currency: 'INR',
        promoCode: input.promoCode, bonusMinor: input.bonusMinor, ...provider, status: 'pending', ...(input.purchase ? { purchase: input.purchase, purchaseStatus: 'pending' } : {}), idempotencyKey: input.key,
      })).toObject();
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
      txn = (await findRecharge(ctx, { idempotencyKey: input.key }))!; // the same request, sent twice at once
      checkout = undefined;
    }
  }
  if (txn.netMinor !== input.amountMinor || (option && txn.status === 'pending' && txn.provider !== option.provider)) throw AppError.conflict('This payment was started with other details. Reload the page and try again.');
  if (txn.status === 'pending' && txn.provider === 'demo') txn = await markPaid(txn, { method: 'upi' });
  if (txn.status === 'pending' && !checkout) {
    // Tried again: it may have been paid without the browser being able to tell us.
    txn = await check(txn);
    if (txn.status === 'pending') {
      checkout = await gateway(txn.provider!).reopen(envOf(txn), txn.providerRef!, { ...input, code: txn.code, methods: option?.methods ?? [] });
      if (!checkout) throw AppError.conflict('This payment has expired. Reload the page and try again.');
    }
  }
  return { transaction: txn, bonusMinor: txn.bonusMinor, checkout: txn.status === 'pending' ? checkout : undefined, ...(txn.status === 'successful' ? await fulfil(txn) : {}) };
}

/** The browser reports a finished Razorpay checkout, signed by Razorpay. */
export async function confirm(ctx: Ctx, b: { orderId: string; paymentId: string; signature: string }) {
  const txn = await findRecharge(ctx, { provider: 'razorpay', providerRef: b.orderId });
  if (!txn) throw AppError.notFound('Payment not found');
  if (!validCheckout(envOf(txn), b.orderId, b.paymentId, b.signature)) throw AppError.badRequest('This payment could not be verified');
  const done = await check(txn, b.paymentId);
  if (done.status === 'pending') throw AppError.conflict('The payment is not complete');
  return { transaction: done, bonusMinor: done.bonusMinor, ...(await fulfil(done)) };
}

/** Checks the customer's unfinished payments with the provider: after Stripe's page, or when the page was closed too early. */
export async function sync(ctx: Ctx) {
  const open = await TransactionModel.find({ tenantId: ctx.tenantId, userId: ctx.userId, type: 'wallet_recharge', provider: { $in: ['razorpay', 'stripe'] }, $or: [{ status: 'pending' }, { status: 'successful', purchaseStatus: 'pending' }], createdAt: { $gt: new Date(Date.now() - RECENT_MS) } })
    .sort({ createdAt: -1 }).limit(5).lean();
  const done = await Promise.all(open.map(async (t) => {
    try { const paid = await check(t); return paid.status === 'successful' ? { netMinor: paid.netMinor, ...(await fulfil(paid)) } : null; }
    catch (err) { logger.warn({ err, code: t.code }, 'Could not check a payment'); return null; }
  }));
  const paid = done.filter((t) => t !== null);
  return {
    addedMinor: paid.filter((t) => !t.consultationId).reduce((sum, t) => sum + t.netMinor, 0), // money that stayed in the wallet
    consultationId: paid.find((t) => t.consultationId)?.consultationId, message: paid.find((t) => t.purchaseError)?.purchaseError,
  };
}

/** A provider reports a payment itself, also when the customer closed the page. Payments that are not ours are ignored. */
export async function confirmFromWebhook(tenantId: Types.ObjectId, provider: Provider, ref: string | null | undefined) {
  const txn = ref && await TransactionModel.findOne({ tenantId, type: 'wallet_recharge', provider, providerRef: ref, $or: [{ status: 'pending' }, { status: 'successful', purchaseStatus: 'pending' }] }).lean();
  if (!txn) return;
  const paid = await check(txn);
  if (paid.status === 'successful') await fulfil(paid);
}

/** Asks the provider whether the money arrived. Nothing the browser or a webhook says is used for the amount. */
async function check(txn: Recharge, paymentId?: string): Promise<Recharge> {
  if (txn.status !== 'pending') return txn;
  const g = gateway(txn.provider!);
  if (!g.ready(envOf(txn))) return txn;
  const paid: Paid | null = await g.paid(envOf(txn), txn.providerRef!, paymentId);
  if (!paid) return txn;
  if (paid.ref !== txn.providerRef || paid.amountMinor !== txn.netMinor || paid.currency !== txn.currency) throw AppError.conflict('The payment does not match');
  return markPaid(txn, { method: paid.method, paymentRef: paid.id });
}

/** Marks the recharge paid and credits the wallet, both or neither, and only once however many times it is reported. */
async function markPaid(txn: Recharge, paid: { method?: string; paymentRef?: string }): Promise<Recharge> {
  return withTransaction(async (session) => {
    const done = await TransactionModel.findOneAndUpdate({ _id: txn._id, status: 'pending' }, { $set: { status: 'successful', ...paid } }, { returnDocument: 'after', session }).lean();
    if (!done) return (await TransactionModel.findById(txn._id).session(session).lean())!;
    const common = { tenantId: done.tenantId, userId: done.userId!, session, idempotencyKey: `recharge:${done.idempotencyKey}` };
    await credit({ ...common, amountMinor: done.netMinor, category: 'recharge', reference: { type: 'transaction', id: String(done._id) }, description: `Wallet recharge ${done.code}` });
    if (done.bonusMinor > 0) {
      // Promo value is granted as bonus balance (spent first on consultations).
      await credit({ ...common, amountMinor: done.bonusMinor, category: 'bonus', balanceType: 'bonus', reference: { type: 'promo', id: done.promoCode! }, description: `Promo ${done.promoCode} bonus` });
      await PromoCodeModel.updateOne({ tenantId: done.tenantId, code: done.promoCode }, { $inc: { usedCount: 1 } }, { session });
    }
    return done;
  });
}
