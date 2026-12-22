'use client';

import { useActionState, useRef } from 'react';
import { createTicket, replyTicket, type FormState } from '@/app/actions/customer';
import { Button } from '@/components/ui';
import { Field, FormMessage, inputCls } from '@/components/ui/form';

const CATS = ['payment', 'refund', 'consultation', 'account', 'privacy', 'technical', 'other'];

export function NewTicketForm() {
  const [s, action, pending] = useActionState<FormState, FormData>(createTicket, {});
  const fe = s.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-4" noValidate>
      <Field id="subject" label="Subject" error={fe.subject}><input id="subject" name="subject" maxLength={140} aria-invalid={!!fe.subject} className={inputCls} /></Field>
      <Field id="category" label="Topic">
        <select id="category" name="category" defaultValue="other" className={inputCls}>{CATS.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</select>
      </Field>
      <Field id="body" label="How can we help?" error={fe.body}><textarea id="body" name="body" rows={5} maxLength={4000} aria-invalid={!!fe.body} className={inputCls} /></Field>
      <FormMessage error={s.error} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? 'Sending…' : 'Send to support'}</Button>
    </form>
  );
}

export function ReplyForm({ id }: { id: string }) {
  const ref = useRef<HTMLFormElement>(null);
  const [s, action, pending] = useActionState<FormState, FormData>(async (p, fd) => {
    const r = await replyTicket(id, p, fd);
    if (r.ok) ref.current?.reset();
    return r;
  }, {});
  return (
    <form ref={ref} action={action} className="mt-4 space-y-2">
      <label htmlFor={`reply-${id}`} className="sr-only">Reply</label>
      <textarea id={`reply-${id}`} name="body" rows={2} placeholder="Write a reply…" className={inputCls} />
      <FormMessage error={s.error ?? s.fieldErrors?.body} />
      <Button type="submit" size="sm" disabled={pending}>{pending ? 'Sending…' : 'Reply'}</Button>
    </form>
  );
}
