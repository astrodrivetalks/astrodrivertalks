import { apiFetch, invalidate, toApiError } from '@/lib/api/browser';
import { goToStripe, payWithRazorpay, type Checkout } from './checkout';

export type PayMethod = 'wallet' | 'direct' | 'razorpay' | 'stripe'; // direct: the default provider, or the demo payment
interface Paid { consultationId?: string; purchaseError?: string; checkout?: Checkout }
/** consultationId: paid and booked. leaving: the browser is on its way to Stripe. */
export interface PayResult { consultationId?: string; error?: string; leaving?: boolean }

/** Pays a provider directly and returns the session it bought. `onWindow` runs just before the payment window opens. */
export async function payDirect(path: string, body: object, onWindow: () => void): Promise<PayResult> {
  try {
    let r = await apiFetch<Paid>(path, { method: 'POST', body: JSON.stringify(body) });
    if (r.checkout?.provider === 'stripe') { goToStripe(r.checkout.url); return { leaving: true }; }
    if (r.checkout) {
      onWindow();
      const paid = await payWithRazorpay(r.checkout);
      if (!paid) return { error: 'The payment was not completed. Nothing was booked.' };
      try { r = await apiFetch<Paid>('/me/wallet/recharge/confirm', { method: 'POST', body: JSON.stringify(paid) }); }
      catch { return { error: 'We could not confirm your payment yet. If money was taken, press Pay again: you will not be charged twice.' }; }
    }
    invalidate();
    return r.consultationId ? { consultationId: r.consultationId } : { error: r.purchaseError ?? 'The session could not be booked. Your payment is safe in your wallet.' };
  } catch (e) { return { error: toApiError(e).message }; }
}
