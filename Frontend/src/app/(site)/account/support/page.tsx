import type { Metadata } from 'next';
import { Suspense } from 'react';
import { authedApi } from '@/lib/api/authed';
import type { Ticket } from '@/lib/account/types';
import { AccountTitle } from '@/components/site/account-title';
import { Alert, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { cx } from '@/components/ui';
import { formatDateTime, humanize } from '@/lib/format';
import { NewTicketForm, ReplyForm } from './support-forms';

export const metadata: Metadata = { title: 'Support' };

async function Tickets({ searchParams }: { searchParams: Promise<{ created?: string }> }) {
  const { created } = await searchParams;
  const tickets = await authedApi<Ticket[]>('/me/tickets', {}, '/account/support');
  return (
    <>
      {created && <div className="mb-5"><Alert tone="success">Ticket <strong>{created}</strong> created. We&apos;ll reply here.</Alert></div>}
      {tickets.length ? (
        <ul className="space-y-3">
          {tickets.map((t, i) => (
            <li key={t._id}>
              <details open={i === 0} className="group rounded-[var(--radius-card)] border border-line bg-surface">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-5">
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-ink-900">{t.subject}</p>
                    <p className="text-xs text-ink-600"><span className="font-mono">{t.code}</span> · {humanize(t.category ?? 'other')} · updated {formatDateTime(t.updatedAt)}</p>
                  </div>
                  <StatusBadge value={t.status} />
                </summary>
                <div className="border-t border-line p-5">
                  <ol className="space-y-3">
                    {t.messages.map((m) => {
                      const mine = m.authorType === 'customer';
                      return (
                        <li key={m._id} className={cx('max-w-[85%] rounded-2xl px-4 py-3 text-sm', mine ? 'ml-auto bg-primary-100 text-ink-900' : 'bg-fundo text-ink-900')}>
                          <p className="text-xs font-semibold text-ink-600">{mine ? 'You' : 'Support team'} · {formatDateTime(m.createdAt)}</p>
                          <p className="mt-1 whitespace-pre-line">{m.body}</p>
                        </li>
                      );
                    })}
                  </ol>
                  {t.status !== 'closed' && <ReplyForm id={t._id} />}
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <Card><EmptyState title="No tickets" description="If something went wrong with a payment or session, tell us here." /></Card>
      )}
    </>
  );
}

export default function SupportPage({ searchParams }: PageProps<'/account/support'>) {
  return (
    <>
      <AccountTitle title="Support" sub="We usually reply within a few hours." />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Suspense fallback={<div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>}>
          <Tickets searchParams={searchParams as Promise<{ created?: string }>} />
        </Suspense>
        <Card className="p-6 xl:self-start">
          <h2 className="mb-4 font-display text-lg font-semibold text-ink-900">New ticket</h2>
          <NewTicketForm />
        </Card>
      </div>
    </>
  );
}
