'use client';

import { useSearchParams } from 'next/navigation';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { Ticket } from '@/lib/account/types';
import { Alert, Card, EmptyState, Skeleton, StatusBadge, cx } from '@/components/ui';
import { formatDateTime, humanize } from '@/lib/format';
import { RequirePermission } from '@/components/session/require-permission';
import { ReplyForm } from './support-forms';

const TICKETS_SKELETON = <div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>;

export function Tickets() {
  const created = useSearchParams().get('created') ?? undefined;
  const q = useApi<Ticket[]>('/me/tickets');
  return <QueryView q={q} skeleton={TICKETS_SKELETON}>{(tickets) => <Body tickets={tickets} created={created} />}</QueryView>;
}

function Body({ tickets, created }: { tickets: Ticket[]; created?: string }) {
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
                  {t.status !== 'closed' && <RequirePermission module="APP_SUPPORT" action="WRITE" fallback={null}><ReplyForm id={t._id} /></RequirePermission>}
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
