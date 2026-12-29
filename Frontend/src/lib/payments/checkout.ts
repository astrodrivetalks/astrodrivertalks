export type Checkout =
  | { provider: 'razorpay'; keyId: string; orderId: string; amountMinor: number; currency: string; methods: string[] }
  | { provider: 'stripe'; url: string };
export interface RazorpayResult { orderId: string; paymentId: string; signature: string }
interface Response { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }
type Razorpay = new (options: Record<string, unknown>) => { open: () => void };

const SRC = 'https://checkout.razorpay.com/v1/checkout.js'; // Razorpay requires loading it from their site
const METHODS = ['upi', 'card', 'netbanking', 'wallet', 'emi', 'paylater'];
let loading: Promise<Razorpay> | undefined;

function load(): Promise<Razorpay> {
  loading ??= new Promise<Razorpay>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => { loading = undefined; script.remove(); reject(new Error('The payment window could not be opened. Check your connection and try again.')); };
    script.src = SRC;
    script.onload = () => { const r = (window as { Razorpay?: Razorpay }).Razorpay; if (r) resolve(r); else fail(); };
    script.onerror = fail;
    document.head.append(script);
  });
  return loading;
}

/** Opens Razorpay's payment window. Resolves with the payment, or null when the customer closes it without paying. */
export async function payWithRazorpay(c: Extract<Checkout, { provider: 'razorpay' }>): Promise<RazorpayResult | null> {
  const Razorpay = await load();
  return new Promise((resolve) => {
    new Razorpay({
      key: c.keyId, order_id: c.orderId, amount: c.amountMinor, currency: c.currency, name: 'Astro Drive Talks', description: 'Add money to wallet', theme: { color: '#171613' },
      ...(c.methods.length ? { method: Object.fromEntries(METHODS.map((m) => [m, c.methods.includes(m)])) } : {}),
      handler: (r: Response) => resolve({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
      modal: { ondismiss: () => resolve(null) },
    }).open();
  });
}

/** Leaves for Stripe's payment page, which returns to the wallet. */
export function goToStripe(url: string) {
  if (new URL(url).host !== 'checkout.stripe.com') throw new Error('The payment page could not be opened.');
  window.location.assign(url);
}
