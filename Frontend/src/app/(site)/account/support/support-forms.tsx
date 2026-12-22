'use client';

import { FormikProvider, Form } from 'formik';
import { createTicket, replyTicket, type FormState } from '@/app/actions/customer';
import { useActionFormik } from '@/lib/forms/formik';
import { replySchema, ticketSchema } from '@/lib/forms/schemas';
import { Button } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { SelectField, TextareaField, TextField } from '@/components/ui/formik-fields';

const CATS = ['payment', 'refund', 'consultation', 'account', 'privacy', 'technical', 'other'];

export function NewTicketForm() {
  const { formik, state } = useActionFormik<{ subject: string; category: string; body: string }, FormState>({
    initialValues: { subject: '', category: 'other', body: '' },
    validationSchema: ticketSchema,
    action: createTicket,
  });
  return (
    <FormikProvider value={formik}>
      <Form className="space-y-4" noValidate>
        <TextField name="subject" id="subject" label="Subject" maxLength={140} />
        <SelectField name="category" id="category" label="Topic">{CATS.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}</SelectField>
        <TextareaField name="body" id="body" label="How can we help?" rows={5} maxLength={4000} />
        <FormMessage error={state.error} />
        <Button type="submit" disabled={formik.isSubmitting} className="w-full">{formik.isSubmitting ? 'Sending…' : 'Send to support'}</Button>
      </Form>
    </FormikProvider>
  );
}

export function ReplyForm({ id }: { id: string }) {
  const { formik, state } = useActionFormik<{ body: string }, FormState>({
    initialValues: { body: '' },
    validationSchema: replySchema,
    action: replyTicket.bind(null, id),
    onResult: (r, h) => { if (r.ok) h.resetForm(); },
  });
  return (
    <FormikProvider value={formik}>
      <Form className="mt-4 space-y-2" noValidate>
        <TextareaField name="body" id={`reply-${id}`} label="Reply" labelHidden rows={2} maxLength={4000} placeholder="Write a reply…" />
        <FormMessage error={state.error} />
        <Button type="submit" size="sm" disabled={formik.isSubmitting}>{formik.isSubmitting ? 'Sending…' : 'Reply'}</Button>
      </Form>
    </FormikProvider>
  );
}
