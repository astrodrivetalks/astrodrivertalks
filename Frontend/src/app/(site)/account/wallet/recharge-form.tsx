'use client';

import { useActionState, useRef, useState, useTransition } from 'react';
import { checkPromo, recharge, type FormState } from '@/app/actions/customer';
import { Button, cx } from '@/components/ui';
import { Field, FormMessage, inputCls } from '@/components/ui/form';
import { formatMoney } from '@/lib/format';

const PRESETS = [100, 200, 500, 1000, 2000, 5000];

export function RechargeForm() {
  const [amount, setAmount] = useState(500);
  const [code, setCode] = useState('');
  const [promo, setPromo] = useState<{ bonusMinor?: number; error?: string; for?: string }>({});
  const [checking, startCheck] = useTransition();
  const key = useRef<string | null>(null);
  const [s, action, pending] = useActionState<FormState, FormData>(async (p, fd) => {
    key.current ??= crypto.randomUUID(); // reused if this attempt is retried
    fd.set('idempotencyKey', key.current);
    const r = await recharge(p, fd);
    if (r.ok) { key.current = null; setCode(''); setPromo({}); }
    return r;
  }, {});
  const applied = promo.for === `${code.toUpperCase()}:${amount}` ? promo : {};

  return (
    <form action={action} className="space-y-5">
      <fieldset>
        <legend className="text-sm font-medium text-ink-900">Amount</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button key={p} type="button" onClick={() => setAmount(p)} aria-pressed={amount === p}
              className={cx('h-11 rounded-2xl border font-ui text-sm font-semibold tabular', amount === p ? 'border-ink-900 bg-primary-100 text-ink-900' : 'border-line text-ink-800 hover:bg-fundo')}>
              ₹{p.toLocaleString('en-IN')}
            </button>
          ))}
        </div>
      </fieldset>
      <Field id="amount" label="Or enter an amount (₹)" error={s.fieldErrors?.amount ?? s.fieldErrors?.amountMinor}>
        <input id="amount" name="amount" type="number" min={1} step="1" inputMode="numeric" value={amount} onChange={(e) => setAmount(Number(e.target.value))} className={inputCls} />
      </Field>
      <Field id="promoCode" label="Promo code" error={applied.error} hint={applied.bonusMinor ? `You get ${formatMoney(applied.bonusMinor)} bonus credit.` : 'Try WELCOME20 on ₹200 or more.'}>
        <div className="flex gap-2">
          <input id="promoCode" name="promoCode" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" className={inputCls} />
          <Button type="button" variant="outline" className="mt-1.5 shrink-0" disabled={!code || checking}
            onClick={() => startCheck(async () => setPromo({ ...(await checkPromo(code, amount)), for: `${code}:${amount}` }))}>
            {checking ? 'Checking…' : 'Apply'}
          </Button>
        </div>
      </Field>
      <FormMessage error={s.error} ok={s.ok} />
      <Button type="submit" disabled={pending || amount < 1} className="w-full" size="lg">
        {pending ? 'Processing…' : `Add ₹${(amount || 0).toLocaleString('en-IN')}`}
      </Button>
      <p className="text-center text-xs text-ink-600">Demo mode: payments are simulated and succeed instantly.</p>
    </form>
  );
}
