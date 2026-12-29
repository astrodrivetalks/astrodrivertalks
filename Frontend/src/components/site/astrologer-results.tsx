'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AstrologerCard } from '@/components/site/astrologer-card';
import { ButtonLink, EmptyState } from '@/components/ui';
import { apiFetch } from '@/lib/api/browser';
import type { Paged } from '@/lib/api/errors';
import type { AstrologerQuery, PublicAstrologer } from '@/lib/site/data';
import { useOnlineIds } from '@/lib/site/online';

const search = (q: AstrologerQuery, page?: number) =>
  new URLSearchParams(Object.entries({ ...q, ...(page ? { page: String(page) } : {}) }).filter(([, v]) => v) as [string, string][]).toString();

/** The found astrologers. When someone goes online or offline, the list is read again if that can change who is in it or the order. */
export function AstrologerResults({ q, loaded }: { q: AstrologerQuery; loaded: Paged<PublicAstrologer> }) {
  const [newer, setNewer] = useState<{ than: typeof loaded; data: typeof loaded }>();
  const data = newer?.than === loaded ? newer.data : loaded;
  const live = useOnlineIds();
  const outdated = !!live && (q.online === 'true'
    ? data.items.some((a) => !live.has(a._id)) || data.total !== live.size
    : (!q.sort || q.sort === 'recommended') && data.items.some((a) => a.isOnline !== live.has(a._id)));
  const query = search(q);

  useEffect(() => {
    if (!outdated) return;
    let left = false;
    // Not all visitors at the same moment.
    const timer = setTimeout(() => {
      apiFetch<typeof loaded>(`/public/astrologers?${query}`).then((d) => { if (!left) setNewer({ than: loaded, data: d }); }, () => undefined);
    }, Math.random() * 800);
    return () => { left = true; clearTimeout(timer); };
  }, [outdated, live, query, loaded]);

  const page = Number(q.page ?? 1);
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  return (
    <>
      <p className="mb-5 text-sm text-ink-600" aria-live="polite">{data.total} {data.total === 1 ? 'astrologer' : 'astrologers'}</p>
      {data.items.length ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {data.items.map((a) => <AstrologerCard key={a._id} a={a} />)}
        </div>
      ) : (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface">
          <EmptyState title="No astrologers match these filters" description="Try another speciality or language, or clear the filters." action={<ButtonLink href="/astrologers" variant="outline">Clear filters</ButtonLink>} />
        </div>
      )}
      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-10 flex justify-center gap-2">
          {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
            <Link key={p} href={`/astrologers?${search(q, p)}`} aria-current={p === page ? 'page' : undefined} className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold ${p === page ? 'bg-ink-900 text-white' : 'border border-line bg-surface text-ink-900 hover:bg-fundo'}`}>{p}</Link>
          ))}
        </nav>
      )}
    </>
  );
}
