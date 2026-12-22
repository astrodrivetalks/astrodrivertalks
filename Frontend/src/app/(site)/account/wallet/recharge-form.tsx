'use client';

import { useRef, useState, useTransition } from 'react';
import { FormikProvider, Form, useField } from 'formik';
import { checkPromo, recharge, type FormState } from '@/app/actions/customer';
import { useActionFormik } from '@/lib/forms/formik';
import { rechargeSchema } from '@/lib/forms/schemas';
import { Button, cx } from '@/components/ui';
import { FormMessage, inputCls } from '@/components/ui/form';
import { TextField, useFieldError } from '@/components/ui/formik-fields';
import { formatMoney } from '@/lib/format';

const PRESETS = [100, 200, 500, 1000, 2000, 5000];

export function RechargeForm() {
  const [promo, setPromo] = useState<{ bonusMinor?: number; error?: string; for?: string }>({});
  const [checking, startCheck] = useTransition();
  const key = useRef<string | null>(null);
  const { formik, state, setState } = useActionFormik<{ amount: number | ''; promoCode: string }, FormState>({
    initialValues: { amount: 500, promoCode: '' },
    validationSchema: rechargeSchema,
    action: recharge,
    prepare: (fd) => { key.current ??= crypto.randomUUID(); fd.set('idempotencyKey', key.current); }, // reused if this attempt is retried
    onResult: (r, h) => { if (r.ok) { key.current = null; setPromo({}); h.resetForm({ values: { amount: formik.values.amount, promoCode: '' } }); } },
  });
  const { amount, promoCode } = formik.values;
  const n = Number(amount) || 0;
  const applied = promo.for === `${promoCode.toUpperCase()}:${n}` ? promo : {};
  const setAmount = (v: number) => { setState({}); formik.setFieldValue('amount', v); };

  return (
    <FormikProvider value={formik}>
      <Form className="space-y-5" noValidate>
        <fieldset>
          <legend className="text-sm font-medium text-ink-900">Amount</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setAmount(p)} aria-pressed={n === p}
                className={cx('h-11 rounded-2xl border font-ui text-sm font-semibold tabular', n === p ? 'border-ink-900 bg-primary-100 text-ink-900' : 'border-line text-ink-800 hover:bg-fundo')}>
                ₹{p.toLocaleString('en-IN')}
              </button>
            ))}
          </div>
        </fieldset>
        <TextField name="amount" id="amount" label="Or enter an amount (₹)" type="number" min={1} max={100000} step="1" inputMode="numeric"
          onChange={(e) => { setState({}); formik.setFieldValue('amount', e.target.value === '' ? '' : Number(e.target.value)); }} />
        <PromoField checking={checking} canApply={!!promoCode} applied={applied} onApply={() => startCheck(async () => setPromo({ ...(await checkPromo(promoCode.toUpperCase(), n)), for: `${promoCode.toUpperCase()}:${n}` }))} />
        <FormMessage error={state.error} ok={state.ok} />
        <Button type="submit" disabled={formik.isSubmitting} className="w-full" size="lg">
          {formik.isSubmitting ? 'Processing…' : `Add ₹${n.toLocaleString('en-IN')}`}
        </Button>
        <p className="text-center text-xs text-ink-600">Demo mode: payments are simulated and succeed instantly.</p>
      </Form>
    </FormikProvider>
  );
}

function PromoField({ checking, canApply, applied, onApply }: { checking: boolean; canApply: boolean; applied: { bonusMinor?: number; error?: string }; onApply: () => void }) {
  const error = useFieldError('promoCode') ?? applied.error;
  return (
    <div>
      <label htmlFor="promoCode" className="block text-sm font-medium text-ink-900">Promo code</label>
      <div className="flex gap-2">
        <PromoInput error={error} />
        <Button type="button" variant="outline" className="mt-1.5 shrink-0" disabled={checking || !canApply} onClick={onApply}>{checking ? 'Checking…' : 'Apply'}</Button>
      </div>
      {error ? <p id="promoCode-error" className="mt-1.5 text-xs font-medium text-danger">{error}</p>
        : <p className="mt-1.5 text-xs text-ink-600">{applied.bonusMinor ? `You get ${formatMoney(applied.bonusMinor)} bonus credit.` : 'Try WELCOME20 on ₹200 or more.'}</p>}
    </div>
  );
}

function PromoInput({ error }: { error?: string }) {
  const [field, , helpers] = useField<string>('promoCode');
  return (
    <input id="promoCode" {...field} onChange={(e) => helpers.setValue(e.target.value.toUpperCase())} autoComplete="off" maxLength={30}
      aria-invalid={!!error} aria-describedby={error ? 'promoCode-error' : undefined} className={inputCls} />
  );
}
