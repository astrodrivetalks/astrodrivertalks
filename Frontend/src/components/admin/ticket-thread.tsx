'use client';

import { FormikProvider, Form } from 'formik';
import { replyToTicket, type FormState } from '@/app/actions/admin';
import { useActionFormik } from '@/lib/forms/formik';
import { adminReplySchema } from '@/lib/forms/schemas';
import { Button, Card, cx } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { TextareaField } from '@/components/ui/formik-fields';

type Msg = { _id: string; authorType: 'customer' | 'agent' | 'system'; body: string; createdAt: string };

export function TicketThread({ id, messages, canReply }: { id: string; messages: Msg[]; canReply: boolean }) {
  const { formik, state } = useActionFormik<{ body: string }, FormState>({
    initialValues: { body: '' }, validationSchema: adminReplySchema, action: replyToTicket.bind(null, id),
  });
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-sm font-semibold tracking-wide text-ink-600 uppercase">Conversation</h2>
      <ol className="mb-5 space-y-3">
        {messages.map((m) => (
          <li key={m._id} className={cx('max-w-[85%] rounded-2xl px-4 py-3 text-sm', m.authorType === 'agent' ? 'ml-auto bg-ink-900 text-white' : 'bg-fundo text-ink-900')}>
            <p className="whitespace-pre-wrap">{m.body}</p>
            <p className={cx('mt-1 text-xs', m.authorType === 'agent' ? 'text-white/60' : 'text-ink-600')}>
              {m.authorType === 'agent' ? 'Support' : 'Customer'} · {new Date(m.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
            </p>
          </li>
        ))}
      </ol>
      {canReply && <FormikProvider value={formik}>
        <Form className="space-y-3" noValidate>
          <TextareaField name="body" id="reply" label="Reply" labelHidden rows={3} maxLength={4000} placeholder="Write a reply to the customer…" />
          <FormMessage error={state.error} />
          <div className="flex justify-end"><Button type="submit" size="sm" disabled={formik.isSubmitting}>{formik.isSubmitting ? 'Sending…' : 'Send reply'}</Button></div>
        </Form>
      </FormikProvider>}
    </Card>
  );
}
