'use client';

import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { CreditCard, Wallet, X } from 'lucide-react';
import { Button, cx } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { useApi } from '@/lib/api/use-api';
import type { WalletSummary } from '@/lib/account/types';
import { formatMoney } from '@/lib/format';
import type { PayMethod, PayResult } from '@/lib/payments/pay-session';

const PROVIDERS = { razorpay: ['Pay directly', 'UPI, card, netbanking or wallet app, with Razorpay'], stripe: ['Pay by card', 'Indian or international card, with Stripe'] } as const;

interface Props {
  dialog: RefObject<HTMLDialogElement | null>;
  title: string;
  sub?: string;
  amountMinor: number;
  /** Direct payment that leaves the page would end a call, so it isn't offered during one. */
  stayOnPage?: boolean;
  children?: ReactNode;
  /** `key` is the same when the same payment is tried again, so nobody pays twice. `hide` closes this popup, which would cover the payment window. */
  onPay: (method: PayMethod, key: string, hide: () => void) => Promise<PayResult>;
  onPaid: (consultationId: string) => void;
  /** What is being bought. Changing it starts a new payment. */
  item: string;
}

/** Asks how to pay: directly (the default) or from the wallet. */
export function PayDialog({ dialog, title, sub, amountMinor, stayOnPage, children, onPay, onPaid, item }: Props) {
  const wallet = useApi<WalletSummary>('/me/wallet').data;
  const [chosen, setChosen] = useState<PayMethod>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const key = useRef<{ id: string; for: string } | null>(null);

  const short = wallet ? Math.max(0, amountMinor - wallet.totalMinor) : 0;
  const providers = (wallet?.payment?.options ?? []).filter((o) => !stayOnPage || o.provider === 'razorpay');
  const options: { method: PayMethod; label: string; note: string; off?: boolean }[] = [
    ...providers.map(({ provider, test }) => ({ method: provider, label: PROVIDERS[provider][0], note: `${PROVIDERS[provider][1]}${test ? ' (test mode)' : ''}` })),
    ...(wallet?.payment?.state === 'demo' ? [{ method: 'direct' as const, label: 'Pay directly', note: 'Demo: no real payment is made' }] : []),
    { method: 'wallet', label: 'Pay from wallet', note: !wallet ? 'Loading balance…' : short ? `Balance ${formatMoney(wallet.totalMinor)}, ${formatMoney(short)} short` : `Balance ${formatMoney(wallet.totalMinor)}`, off: !wallet || short > 0 },
  ];
  const method = (options.find((o) => o.method === chosen && !o.off) ?? options.find((o) => !o.off))?.method;

  async function submit() {
    if (!method || busy) return;
    const wanted = `${method}:${item}`;
    if (key.current?.for !== wanted) key.current = { id: crypto.randomUUID(), for: wanted };
    setBusy(true); setError(undefined);
    const r = await onPay(method, key.current.id, () => dialog.current?.close());
    if (r.leaving) return; // stays busy until the page is gone
    setBusy(false);
    if (r.consultationId) { key.current = null; dialog.current?.close(); onPaid(r.consultationId); return; }
    setError(r.error);
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }

  return (
    <dialog ref={dialog} aria-label={title} onCancel={(e) => { if (busy) e.preventDefault(); }}
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-md overflow-y-auto rounded-3xl bg-surface p-5 text-ink-900 shadow-2xl backdrop:bg-ink-900/60 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-bold">{title}</h2>
          {sub && <p className="text-sm text-ink-600">{sub}</p>}
        </div>
        <button type="button" onClick={() => dialog.current?.close()} disabled={busy} aria-label="Close" className="-mt-1 -mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-fundo disabled:opacity-40"><X size={20} aria-hidden /></button>
      </div>
      <div className="mt-4 space-y-4">
        {children}
        <fieldset disabled={busy}>
          <legend className="text-sm font-medium">How do you want to pay?</legend>
          <div className="mt-1.5 space-y-2">
            {options.map((o) => {
              const Icon = o.method === 'wallet' ? Wallet : CreditCard;
              return (
                <label key={o.method} className={cx('flex items-start gap-3 rounded-2xl border p-3', o.off ? 'cursor-not-allowed border-line opacity-60' : 'cursor-pointer', method === o.method ? 'border-ink-900 bg-primary-50' : 'border-line')}>
                  <input type="radio" name="pay-method" value={o.method} checked={method === o.method} disabled={o.off} onChange={() => { setChosen(o.method); setError(undefined); }} className="mt-0.5 h-4 w-4 shrink-0 accent-ink-900" />
                  <span className="min-w-0 flex-1 text-sm font-semibold">{o.label}<span className="block text-xs font-normal text-ink-600">{o.note}</span></span>
                  <Icon size={18} className="mt-0.5 shrink-0 text-ink-600" aria-hidden />
                </label>
              );
            })}
          </div>
        </fieldset>
        <FormMessage error={error} />
        <Button type="button" className="w-full" size="lg" disabled={!method || busy} onClick={() => void submit()}>{busy ? 'Processing…' : `Pay ${formatMoney(amountMinor)}`}</Button>
      </div>
    </dialog>
  );
}
