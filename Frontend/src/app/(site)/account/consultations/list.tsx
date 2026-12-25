'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { MessageCircle, Phone, Video } from 'lucide-react';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { Paged } from '@/lib/api/errors';
import type { MyConsultation } from '@/lib/account/types';
import { Alert, Avatar, ButtonLink, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { formatDateTime, formatMoney } from '@/lib/format';
import { useSession } from '@/components/session/session-provider';
import { can } from '@/lib/permissions';
import { CancelButton, ReviewForm } from './actions-ui';

const ICON = { chat: MessageCircle, audio: Phone, video: Video };
const OPEN_LABEL = { chat: 'Open chat', audio: 'Join call', video: 'Join video call' };
const LIST_SKELETON = <div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>;

export function List() {
  const params = useSearchParams();
  const sp = { page: params.get('page') ?? undefined, booked: params.get('booked') ?? undefined };
  const page = Math.max(1, Number(sp.page ?? 1) || 1);
  const asAstrologer = useSession().user?.userType === 'astrologer';
  const q = useApi<Paged<MyConsultation>>(`/me/consultations?page=${page}&limit=10${asAstrologer ? '&as=astrologer' : ''}`);
  // New bookings and status changes appear without reloading the page.
  const { reload } = q;
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 20_000);
    return () => clearInterval(t);
  }, [reload]);
  return <QueryView q={q} skeleton={LIST_SKELETON}>{(d) => <Body d={d} sp={sp} page={page} asAstrologer={asAstrologer} />}</QueryView>;
}

function Body({ d, sp, page, asAstrologer }: { d: Paged<MyConsultation>; sp: { booked?: string }; page: number; asAstrologer: boolean }) {
  const canWrite = can(useSession().user, 'APP_CONSULTATIONS', 'WRITE');
  const pages = Math.ceil(d.total / d.limit);
  return (
    <>
      {sp.booked && <div className="mb-5"><Alert tone="success">Booked <strong>{sp.booked}</strong>. Open it below to start. The amount has been held from your wallet, and the time starts when you are both there.</Alert></div>}
      {d.items.length ? (
        <ul className="space-y-3">
          {d.items.map((c) => {
            const I = ICON[c.type];
            return (
              <li key={c._id}>
                <Card className="p-5">
                  <div className="flex flex-wrap items-center gap-4">
                    <Avatar name={asAstrologer ? c.customerId?.name : c.astrologerId?.displayName} photo={asAstrologer ? c.customerId?.photoUrl : c.astrologerId?.photoUrl} size={48} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink-900">
                        {asAstrologer ? (c.customerId?.name ?? 'Customer') : c.astrologerId ? <Link href={`/astrologers/${c.astrologerId.slug}`} className="hover:underline">{c.astrologerId.displayName}</Link> : 'Astrologer'}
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
                  <div className="mt-4 flex flex-wrap gap-2">
                    {canWrite && ['confirmed', 'in_progress'].includes(c.status)
                      ? <ButtonLink href={`/account/consultations/${c._id}`} size="sm"><I size={16} aria-hidden /> {OPEN_LABEL[c.type]}</ButtonLink>
                      : <ButtonLink href={`/account/consultations/${c._id}`} size="sm" variant="outline">View session</ButtonLink>}
                    {canWrite && !asAstrologer && ['requested', 'confirmed'].includes(c.status) && <CancelButton id={c._id} />}
                  </div>
                  {canWrite && !asAstrologer && c.status === 'completed' && !c.reviewed && <div className="mt-4"><ReviewForm id={c._id} /></div>}
                </Card>
              </li>
            );
          })}
        </ul>
      ) : (
        <Card><EmptyState title="No consultations yet" description={asAstrologer ? 'Bookings from customers appear here. If you expected some, ask an administrator to link your account to your astrologer profile.' : 'Book a chat or call with an astrologer.'} action={canWrite && !asAstrologer && <ButtonLink href="/astrologers">Find an astrologer</ButtonLink>} /></Card>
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
