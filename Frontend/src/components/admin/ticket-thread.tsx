'use client';

import { useActionState } from 'react';
import { replyToTicket } from '@/app/actions/admin';
import { Button, Card, cx } from '@/components/ui';

type Msg = { _id: string; authorType: 'customer' | 'agent' | 'system'; body: string; createdAt: string };

export function TicketThread({ id, messages }: { id: string; messages: Msg[] }) {
  const [state, action, pending] = useActionState(replyToTicket.bind(null, id), {});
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
      <form action={action} className="space-y-3">
        <label htmlFor="reply" className="sr-only">Reply</label>
        <textarea id="reply" name="body" rows={3} placeholder="Write a reply to the customer…" className="w-full rounded-xl border border-line px-3.5 py-2.5 text-sm focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none" />
        {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        <div className="flex justify-end"><Button type="submit" size="sm" disabled={pending}>{pending ? 'Sending…' : 'Send reply'}</Button></div>
      </form>
    </Card>
  );
}
