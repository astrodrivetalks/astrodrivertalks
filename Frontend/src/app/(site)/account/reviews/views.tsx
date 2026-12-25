'use client';

import { useSearchParams } from 'next/navigation';
import { QueryView } from '@/components/session/query-view';
import { Pager } from '@/components/site/pager';
import { Avatar, Card, EmptyState, Skeleton, Stars } from '@/components/ui';
import type { MyReviews } from '@/lib/account/types';
import { useApi } from '@/lib/api/use-api';
import { formatDate } from '@/lib/format';

export function Reviews() {
  const page = Math.max(1, Number(useSearchParams().get('page') ?? 1) || 1);
  const q = useApi<MyReviews>(`/me/astrologer/reviews?page=${page}&limit=10`);
  return (
    <QueryView q={q} skeleton={<Skeleton className="h-96" />}>
      {(d) => (d.total ? (
        <>
          <Card className="mb-5 flex flex-wrap items-center gap-x-10 gap-y-4 p-6">
            <div>
              <p className="font-ui text-4xl font-semibold text-ink-900 tabular">{d.average.toFixed(1)}</p>
              <p className="text-sm text-ink-600">{d.total} {d.total === 1 ? 'review' : 'reviews'}</p>
            </div>
            <ul className="flex flex-wrap gap-2" aria-label="Reviews by rating">
              {d.counts.map((c) => <li key={c.rating} className="rounded-full bg-fundo px-3 py-1.5 text-sm text-ink-800 tabular"><span className="font-semibold">{c.rating}★</span> {c.count}</li>)}
            </ul>
          </Card>
          <Card className="overflow-hidden">
            <ul className="divide-y divide-line">
              {d.items.map((r) => (
                <li key={r._id} className="px-6 py-4">
                  <div className="flex items-center justify-between gap-3"><p className="flex items-center gap-2.5 font-semibold text-ink-900"><Avatar name={r.customerName ?? 'Customer'} photo={r.customerPhotoUrl} size={36} />{r.customerName ?? 'Customer'}</p><Stars value={r.rating} /></div>
                  {r.comment && <p className="mt-1 text-sm break-words text-ink-800">{r.comment}</p>}
                  <p className="mt-1 text-xs text-ink-600">{formatDate(r.createdAt)}</p>
                </li>
              ))}
            </ul>
            <Pager page={page} pages={Math.ceil(d.total / d.limit)} />
          </Card>
        </>
      ) : <Card><EmptyState title="No reviews yet" description="Customers can leave one after a completed session." /></Card>)}
    </QueryView>
  );
}
