'use client';

import { useActionState, useState } from 'react';
import { cancelConsultation, reviewConsultation, type FormState } from '@/app/actions/customer';
import { Button, cx } from '@/components/ui';
import { FormMessage, inputCls } from '@/components/ui/form';

export function CancelButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [s, action, pending] = useActionState<FormState, FormData>(cancelConsultation.bind(null, id), {});
  if (s.ok) return <FormMessage ok={s.ok} />;
  if (!open) return <Button variant="danger" size="sm" onClick={() => setOpen(true)}>Cancel</Button>;
  return (
    <form action={action} className="w-full space-y-2">
      <label htmlFor={`reason-${id}`} className="sr-only">Reason</label>
      <input id={`reason-${id}`} name="reason" placeholder="Reason (optional)" className={inputCls} />
      <FormMessage error={s.error} />
      <div className="flex gap-2">
        <Button type="submit" variant="danger" size="sm" disabled={pending}>{pending ? 'Cancelling…' : 'Confirm cancellation'}</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Keep booking</Button>
      </div>
    </form>
  );
}

export function ReviewForm({ id }: { id: string }) {
  const [rating, setRating] = useState(0);
  const [s, action, pending] = useActionState<FormState, FormData>(reviewConsultation.bind(null, id), {});
  if (s.ok) return <FormMessage ok={s.ok} />;
  return (
    <form action={action} className="w-full space-y-2 rounded-2xl bg-fundo p-4">
      <input type="hidden" name="rating" value={rating} />
      <fieldset>
        <legend className="text-sm font-medium text-ink-900">Rate this session</legend>
        <div className="mt-1 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? 's' : ''}`} aria-pressed={rating === n}
              className={cx('text-2xl leading-none', n <= rating ? 'text-warning' : 'text-line hover:text-warning/60')}>★</button>
          ))}
        </div>
      </fieldset>
      <label htmlFor={`comment-${id}`} className="sr-only">Comment</label>
      <textarea id={`comment-${id}`} name="comment" rows={2} maxLength={1000} placeholder="What helped? (optional)" className={inputCls} />
      <FormMessage error={s.error ?? s.fieldErrors?.rating} />
      <Button type="submit" size="sm" disabled={pending || !rating}>{pending ? 'Sending…' : 'Submit review'}</Button>
    </form>
  );
}
