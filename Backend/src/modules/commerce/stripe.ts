import { env, pick, request, signed, type Environment, type Gateway } from './gateway.js';

interface Session { id: string; url: string | null; status: 'open' | 'complete' | 'expired'; payment_status: string; amount_total: number; currency: string; payment_intent: string | null }

const key = (e: Environment) => (e === 'production' ? pick(env.STRIPE_LIVE_SECRET, env.STRIPE_SECRET_KEY, 'sk_live_') : pick(env.STRIPE_TEST_SECRET, env.STRIPE_SECRET_KEY, 'sk_test_'));
const call = <T>(e: Environment, path: string, body?: Record<string, string>, idempotencyKey?: string) => request<T>(`https://api.stripe.com/v1${path}`, {
  method: body ? 'POST' : 'GET', body: body && new URLSearchParams(body),
  headers: { authorization: `Bearer ${key(e)}`, ...(idempotencyKey ? { 'idempotency-key': idempotencyKey } : {}) },
});
const session = (e: Environment, ref: string) => call<Session>(e, `/checkout/sessions/${encodeURIComponent(ref)}`);

/** Stripe's own payment page. The customer comes back to `returnTo`, where the wallet page asks us to check the payment. */
export const stripe: Gateway = {
  settings: (e) => (e === 'production' ? 'STRIPE_LIVE_SECRET' : 'STRIPE_TEST_SECRET'),
  ready: (e) => !!key(e),
  ping: (e) => call(e, '/checkout/sessions?limit=1'),
  open: async (e, o) => {
    const s = await call<Session>(e, '/checkout/sessions', {
      mode: 'payment', 'payment_method_types[0]': 'card', client_reference_id: o.code, success_url: o.returnTo, cancel_url: o.returnTo,
      'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': 'inr', 'line_items[0][price_data][unit_amount]': String(o.amountMinor),
      'line_items[0][price_data][product_data][name]': 'Add money to wallet',
    }, `recharge-${o.key}`);
    return { ref: s.id, checkout: { provider: 'stripe', url: s.url! } };
  },
  reopen: async (e, ref) => { const s = await session(e, ref); return s.status === 'open' && s.url ? { provider: 'stripe', url: s.url } : null; },
  paid: async (e, ref) => {
    const s = await session(e, ref);
    return s.payment_status === 'paid' && s.payment_intent ? { id: s.payment_intent, ref: s.id, amountMinor: s.amount_total, currency: s.currency.toUpperCase(), method: 'card' } : null;
  },
  refund: async (e, paymentId, amountMinor, idempotencyKey) => (await call<{ id: string }>(e, '/refunds', { payment_intent: paymentId, amount: String(amountMinor) }, idempotencyKey)).id,
};

/** The header is `t=<seconds>,v1=<signature>`, the signature covering the time and the body. Old ones are refused. */
export function validStripeWebhook(body: Buffer, header: string) {
  const parts = header.split(',').map((p) => p.trim().split('=') as [string, string]);
  const t = parts.find(([k]) => k === 't')?.[1];
  if (!t || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const content = Buffer.concat([Buffer.from(`${t}.`), body]);
  return parts.some(([k, v]) => k === 'v1' && signed(v ?? '', content, env.STRIPE_WEBHOOK_SECRET));
}
