'use client';

import { useState } from 'react';
import { FormikProvider, Form } from 'formik';
import { cancelConsultation, reviewConsultation, type FormState } from '@/app/actions/customer';
import { useActionFormik } from '@/lib/forms/formik';
import { cancelSchema, reviewSchema } from '@/lib/forms/schemas';
import { Button, Skeleton, cx } from '@/components/ui';
import { useApi } from '@/lib/api/use-api';
import type { CancelRefund } from '@/lib/account/types';
import { formatMoney } from '@/lib/format';
import { FormMessage } from '@/components/ui/form';
import { FieldError, TextareaField, TextField } from '@/components/ui/formik-fields';

export function CancelButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const quote = useApi<CancelRefund>(open ? `/me/consultations/${id}/cancel-quote` : null);
  const { formik, state } = useActionFormik<{ reason: string; to: string }, FormState>({
    initialValues: { reason: '', to: 'wallet' }, validationSchema: cancelSchema, action: cancelConsultation.bind(null, id, quote.data?.refundMinor),
  });
  const send = async (to: string) => { await formik.setFieldValue('to', to); await formik.submitForm(); };
  const r = quote.data, busy = formik.isSubmitting;
  if (state.ok) return <FormMessage ok={state.ok} />;
  if (!open) return <Button variant="danger" size="sm" onClick={() => setOpen(true)}>Cancel</Button>;
  return (
    <FormikProvider value={formik}>
      <Form className="w-full space-y-2" noValidate>
        <button type="submit" disabled hidden /> {/* Enter in the reason must not choose where the refund goes */}
        <TextField name="reason" id={`reason-${id}`} label="Reason" labelHidden placeholder="Reason (optional)" maxLength={300} />
        {r ? <RefundLines r={r} /> : !quote.error && <Skeleton className="h-16 max-w-sm" />}
        <FormMessage error={state.error ?? quote.error?.message} />
        <div className="flex flex-wrap gap-2">
          {r?.payBack && <Button type="button" variant="danger" size="sm" disabled={busy} onClick={() => send('original_method')}>{busy && formik.values.to !== 'wallet' ? 'Cancelling…' : 'Cancel, refund to payment method'}</Button>}
          <Button type="button" variant="danger" size="sm" disabled={busy || !r} onClick={() => send('wallet')}>{busy && formik.values.to === 'wallet' ? 'Cancelling…' : !r ? 'Cancel session' : r.refundMinor ? 'Cancel, refund to wallet' : 'Cancel without a refund'}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Keep booking</Button>
        </div>
        {r?.payBack && <p className="text-xs text-ink-600">The wallet gets it at once. Your payment method ({r.payBack === 'stripe' ? 'Stripe' : 'Razorpay'}) can take 5–10 working days.</p>}
      </Form>
    </FormikProvider>
  );
}

/** Paid, what is kept, and what goes back. */
export function RefundLines({ r, done }: { r: CancelRefund; done?: boolean }) {
  const line = 'flex justify-between gap-4';
  return (
    <dl className="max-w-sm space-y-1 rounded-2xl bg-fundo px-4 py-3 text-sm text-ink-600 tabular">
      <div className={line}><dt>Paid</dt><dd>{formatMoney(r.paidMinor)}</dd></div>
      {r.feeMinor > 0 && <div className={line}><dt>Cancellation charge</dt><dd className="whitespace-nowrap">− {formatMoney(r.feeMinor)}</dd></div>}
      {r.taxMinor > 0 && <div className={line}><dt>{r.taxType ?? 'Tax'} on the charge ({r.taxPercent}%)</dt><dd className="whitespace-nowrap">− {formatMoney(r.taxMinor)}</dd></div>}
      <div className={cx(line, 'border-t border-line pt-1 font-semibold text-ink-900')}><dt>{!done ? 'Your refund' : r.destination === 'original_method' ? 'Refund to payment method' : 'Refunded to wallet'}</dt><dd>{formatMoney(r.refundMinor)}</dd></div>
      {done && r.destination === 'original_method' && <div className="text-xs">It can take 5–10 working days to arrive.</div>}
      {done && r.returned && <div className="text-xs">It could not be sent to your payment method, so it is in your wallet.</div>}
    </dl>
  );
}

export function ReviewForm({ id }: { id: string }) {
  const { formik, state } = useActionFormik<{ rating: number; comment: string }, FormState>({
    initialValues: { rating: 0, comment: '' }, validationSchema: reviewSchema, action: reviewConsultation.bind(null, id),
  });
  if (state.ok) return <FormMessage ok={state.ok} />;
  const rating = formik.values.rating;
  return (
    <FormikProvider value={formik}>
      <Form className="w-full space-y-2 rounded-2xl bg-fundo p-4" noValidate>
        <fieldset>
          <legend className="text-sm font-medium text-ink-900">Rate this session</legend>
          <div className="mt-1 flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" onClick={() => formik.setFieldValue('rating', n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={rating === n}
                className={cx('text-2xl leading-none', n <= rating ? 'text-warning' : 'text-line hover:text-warning/60')}>★</button>
            ))}
          </div>
          <FieldError name="rating" />
        </fieldset>
        <TextareaField name="comment" id={`comment-${id}`} label="Comment" labelHidden rows={2} maxLength={1000} placeholder="What helped? (optional)" />
        <FormMessage error={state.error} />
        <Button type="submit" size="sm" disabled={formik.isSubmitting}>{formik.isSubmitting ? 'Sending…' : 'Submit review'}</Button>
      </Form>
    </FormikProvider>
  );
}
