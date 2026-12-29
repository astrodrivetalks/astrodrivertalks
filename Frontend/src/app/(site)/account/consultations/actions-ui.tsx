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
  const { formik, state } = useActionFormik<{ reason: string }, FormState>({
    initialValues: { reason: '' }, validationSchema: cancelSchema, action: cancelConsultation.bind(null, id, quote.data?.refundMinor),
  });
  if (state.ok) return <FormMessage ok={state.ok} />;
  if (!open) return <Button variant="danger" size="sm" onClick={() => setOpen(true)}>Cancel</Button>;
  return (
    <FormikProvider value={formik}>
      <Form className="w-full space-y-2" noValidate>
        <TextField name="reason" id={`reason-${id}`} label="Reason" labelHidden placeholder="Reason (optional)" maxLength={300} />
        {quote.data ? <RefundLines r={quote.data} /> : !quote.error && <Skeleton className="h-16 max-w-sm" />}
        <FormMessage error={state.error ?? quote.error?.message} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" variant="danger" size="sm" disabled={formik.isSubmitting || !quote.data}>{formik.isSubmitting ? 'Cancelling…' : quote.data ? `Cancel and refund ${formatMoney(quote.data.refundMinor)}` : 'Cancel session'}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Keep booking</Button>
        </div>
      </Form>
    </FormikProvider>
  );
}

/** Paid, what is kept, and what goes back to the wallet. */
export function RefundLines({ r, done }: { r: CancelRefund; done?: boolean }) {
  const line = 'flex justify-between gap-4';
  return (
    <dl className="max-w-sm space-y-1 rounded-2xl bg-fundo px-4 py-3 text-sm text-ink-600 tabular">
      <div className={line}><dt>Paid</dt><dd>{formatMoney(r.paidMinor)}</dd></div>
      {r.feeMinor > 0 && <div className={line}><dt>Cancellation charge</dt><dd className="whitespace-nowrap">− {formatMoney(r.feeMinor)}</dd></div>}
      {r.taxMinor > 0 && <div className={line}><dt>{r.taxType ?? 'Tax'} on the charge ({r.taxPercent}%)</dt><dd className="whitespace-nowrap">− {formatMoney(r.taxMinor)}</dd></div>}
      <div className={cx(line, 'border-t border-line pt-1 font-semibold text-ink-900')}><dt>{done ? 'Refunded to wallet' : 'Refund to your wallet'}</dt><dd>{formatMoney(r.refundMinor)}</dd></div>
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
