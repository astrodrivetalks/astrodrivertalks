import { env, pick, request, signed, type Environment, type Gateway, type Order } from './gateway.js';

interface Payment { id: string; order_id: string; amount: number; currency: string; status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed'; method?: string }

function keys(e: Environment) {
  const live = e === 'production';
  const id = pick(live ? env.RAZORPAY_LIVE_KEY_ID : env.RAZORPAY_TEST_KEY_ID, env.RAZORPAY_KEY_ID, live ? 'rzp_live_' : 'rzp_test_');
  // A secret doesn't show its kind, so it is taken from the same pair as the id.
  const secret = id === env.RAZORPAY_KEY_ID && !(live ? env.RAZORPAY_LIVE_SECRET : env.RAZORPAY_TEST_SECRET) ? env.RAZORPAY_KEY_SECRET : live ? env.RAZORPAY_LIVE_SECRET : env.RAZORPAY_TEST_SECRET;
  return id && secret ? { id, secret } : undefined;
}

function call<T>(e: Environment, path: string, body?: object, headers?: Record<string, string>): Promise<T> {
  const k = keys(e)!;
  return request<T>(`https://api.razorpay.com/v1${path}`, {
    method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    headers: { authorization: `Basic ${Buffer.from(`${k.id}:${k.secret}`).toString('base64')}`, 'content-type': 'application/json', ...headers },
  });
}

const checkout = (e: Environment, ref: string, o: Order) => ({ provider: 'razorpay' as const, keyId: keys(e)!.id, orderId: ref, amountMinor: o.amountMinor, currency: 'INR', methods: o.methods });

export const razorpay: Gateway = {
  settings: (e) => (e === 'production' ? 'RAZORPAY_LIVE_KEY_ID and RAZORPAY_LIVE_SECRET' : 'RAZORPAY_TEST_KEY_ID and RAZORPAY_TEST_SECRET'),
  ready: (e) => !!keys(e),
  ping: (e) => call(e, '/orders?count=1'),
  open: async (e, o) => {
    const { id } = await call<{ id: string }>(e, '/orders', { amount: o.amountMinor, currency: 'INR', receipt: o.code });
    return { ref: id, checkout: checkout(e, id, o) };
  },
  reopen: async (e, ref, o) => checkout(e, ref, o),
  paid: async (e, ref, paymentId) => {
    const found = paymentId ? await call<Payment>(e, `/payments/${encodeURIComponent(paymentId)}`)
      : (await call<{ items: Payment[] }>(e, `/orders/${encodeURIComponent(ref)}/payments`)).items.find((p) => p.status === 'captured' || p.status === 'authorized');
    if (!found) return null;
    let p = found;
    if (p.status === 'authorized' && p.order_id === ref) {
      // An account can be set to leave payments only authorized. The webhook can capture it at the same moment;
      // then this is refused, and the payment is read again.
      const path = `/payments/${encodeURIComponent(p.id)}`;
      p = await call<Payment>(e, `${path}/capture`, { amount: p.amount, currency: p.currency }).catch(() => call<Payment>(e, path));
    }
    return p.status === 'captured' ? { id: p.id, ref: p.order_id, amountMinor: p.amount, currency: p.currency, method: p.method } : null;
  },
  refund: async (e, paymentId, amountMinor, key) => (await call<{ id: string }>(e, `/payments/${encodeURIComponent(paymentId)}/refund`, { amount: amountMinor }, { 'x-refund-idempotency': key })).id,
};

export const validCheckout = (e: Environment, orderId: string, paymentId: string, signature: string) => signed(signature, `${orderId}|${paymentId}`, keys(e)?.secret);
export const validRazorpayWebhook = (body: Buffer, signature: string) => signed(signature, body, env.RAZORPAY_WEBHOOK_SECRET);
