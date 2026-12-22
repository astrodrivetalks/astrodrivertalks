import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { MessageCircle, Phone, Video } from 'lucide-react';
import { authedApi } from '@/lib/api/authed';
import type { Paged } from '@/lib/api/client';
import type { MyConsultation } from '@/lib/account/types';
import { AccountTitle } from '@/components/site/account-title';
import { Alert, Avatar, ButtonLink, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { formatDateTime, formatMoney } from '@/lib/format';
import { CancelButton, ReviewForm } from './actions-ui';

export const metadata: Metadata = { title: 'Consultations' };
const ICON = { chat: MessageCircle, audio: Phone, video: Video };

async function List({ searchParams }: { searchParams: Promise<{ page?: string; booked?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const d = await authedApi<Paged<MyConsultation>>(`/me/consultations?page=${page}&limit=10`, {}, '/account/consultations');
  const pages = Math.ceil(d.total / d.limit);
  return (
    <>
      {sp.booked && <div className="mb-5"><Alert tone="success">Booked <strong>{sp.booked}</strong>. The astrologer will confirm shortly; the amount has been held from your wallet.</Alert></div>}
      {d.items.length ? (
        <ul className="space-y-3">
          {d.items.map((c) => {
            const I = ICON[c.type];
            return (
              <li key={c._id}>
                <Card className="p-5">
                  <div className="flex flex-wrap items-center gap-4">
                    <Avatar name={c.astrologerId?.displayName} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink-900">
                        {c.astrologerId ? <Link href={`/astrologers/${c.astrologerId.slug}`} className="hover:underline">{c.astrologerId.displayName}</Link> : 'Astrologer'}
                      </p>
                      <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-600">
                        <I size={14} aria-hidden /> {c.type === 'audio' ? 'Call' : c.type === 'chat' ? 'Chat' : 'Video'} · {c.durationMinutes} min · {c.scheduledAt ? formatDateTime(c.scheduledAt) : `Booked ${formatDateTime(c.createdAt)}`}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-ink-400">{c.code}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-ui text-lg font-semibold text-ink-900 tabular">{formatMoney(c.amountMinor)}</p>
                      <StatusBadge value={c.status} />
                    </div>
                  </div>
                  {c.notes && <p className="mt-3 rounded-xl bg-fundo px-3.5 py-2.5 text-sm text-ink-800">“{c.notes}”</p>}
                  {['requested', 'confirmed'].includes(c.status) && <div className="mt-4 flex flex-wrap gap-2"><CancelButton id={c._id} /></div>}
                  {c.status === 'completed' && !c.reviewed && <div className="mt-4"><ReviewForm id={c._id} /></div>}
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card><EmptyState title="No consultations yet" description="Book a chat or call with an astrologer." action={<ButtonLink href="/astrologers">Find an astrologer</ButtonLink>} /></Card>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-between text-sm">
          {page > 1 ? <Link href={`?page=${page - 1}`} className="font-semibold hover:underline">← Newer</Link> : <span />}
          <span className="text-ink-600">Page {page} of {pages}</span>
          {page < pages ? <Link href={`?page=${page + 1}`} className="font-semibold hover:underline">Older →</Link> : <span />}
        </nav>
      )}
    </>
  );
}

export default function ConsultationsPage({ searchParams }: PageProps<'/account/consultations'>) {
  return (
    <>
      <AccountTitle title="Consultations" sub="Upcoming and past sessions." action={<ButtonLink href="/astrologers" size="sm">Book new</ButtonLink>} />
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}>
        <List searchParams={searchParams as Promise<{ page?: string; booked?: string }>} />
      </Suspense>
    </>
  );
}
