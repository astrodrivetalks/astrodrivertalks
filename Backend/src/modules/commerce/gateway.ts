import crypto from 'node:crypto';
import { env } from '../../config/environment.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/AppError.js';

export type Environment = 'sandbox' | 'production';
export type Provider = 'razorpay' | 'stripe';
/** What the browser needs to let the customer pay. */
export type Checkout =
  | { provider: 'razorpay'; keyId: string; orderId: string; amountMinor: number; currency: string; methods: string[] }
  | { provider: 'stripe'; url: string };
/** A payment whose money was collected. `ref` is the order (Razorpay) or checkout session (Stripe) it belongs to. */
export interface Paid { id: string; ref: string; amountMinor: number; currency: string; method?: string }
export interface Order { amountMinor: number; code: string; key: string; methods: string[]; returnTo: string }

export interface Gateway {
  /** The backend settings this provider needs, for messages to admins. */
  settings: (e: Environment) => string;
  /** The keys for this environment are set, and are of that kind: a sandbox can never charge real money. */
  ready: (e: Environment) => boolean;
  /** Makes a harmless request with the keys. */
  ping: (e: Environment) => Promise<unknown>;
  open: (e: Environment, order: Order) => Promise<{ ref: string; checkout: Checkout }>;
  /** Lets the customer continue a payment that was started before; null when it can't be continued. */
  reopen: (e: Environment, ref: string, order: Order) => Promise<Checkout | null>;
  paid: (e: Environment, ref: string, paymentId?: string) => Promise<Paid | null>;
  /** The same key never refunds twice. Returns the provider's refund id. */
  refund: (e: Environment, paymentId: string, amountMinor: number, key: string) => Promise<string>;
}

export const REFUSED = 'PAYMENT_REFUSED';
export const KEYS_REFUSED = 'PAYMENT_KEYS_REFUSED';

export async function request<T>(url: string, init: RequestInit): Promise<T> {
  const path = new URL(url).pathname;
  let res: Response;
  try { res = await fetch(url, { ...init, signal: AbortSignal.timeout(15_000) }); }
  catch (err) { logger.error({ err, path }, 'Payment request failed'); throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment service did not respond. Please try again.'); }
  const data = await res.json().catch(() => null) as (T & { error?: { description?: string; message?: string } }) | null;
  if (res.ok && data) return data;
  const reason = (data?.error?.description ?? data?.error?.message ?? '').replace(/\b(sk|rk|rzp)_\w+(\*+\w*)?/g, '<key>').slice(0, 200);
  logger.error({ path, status: res.status, reason }, 'Payment provider refused a request');
  if (res.status === 401 || res.status === 403) throw new AppError(502, KEYS_REFUSED, 'The payment service did not accept our account. Please contact support.');
  // 409 and 429: the same request is still running, or too many. Those may be repeated; other refusals are final.
  if (res.status >= 400 && res.status < 500 && ![408, 409, 429].includes(res.status)) throw new AppError(400, REFUSED, `The payment service refused this: ${reason || 'no reason given'}`);
  throw new AppError(502, 'PAYMENT_PROVIDER_ERROR', 'The payment service did not respond. Please try again.');
}

/** Compares an HMAC-SHA256 signature without revealing by timing how much of it was right. */
export function signed(signature: string, content: string | Buffer, secret: string | undefined) {
  if (!secret) return false;
  const expected = Buffer.from(crypto.createHmac('sha256', secret).update(content).digest('hex'));
  const given = Buffer.from(signature);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

/** The key for an environment: its own setting, or the general one when that is of the right kind. */
export const pick = (own: string | undefined, general: string | undefined, prefix: string) => [own, general].find((k) => k?.startsWith(prefix));
export { env };
