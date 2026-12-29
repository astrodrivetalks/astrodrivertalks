'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Clock, MapPin } from 'lucide-react';
import { RequirePermission } from '@/components/session/require-permission';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { Paged } from '@/lib/api/errors';
import { relationshipLabel } from '@/lib/account/relationships';
import type { BirthProfile } from '@/lib/account/types';
import { Alert, Badge, ButtonLink, Card, EmptyState, Skeleton } from '@/components/ui';
import { formatDate } from '@/lib/format';

const LIST_SKELETON = <div className="grid grid-cols-1 gap-4 md:grid-cols-2"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>;

export function List() {
  const params = useSearchParams();
  const sp = { saved: params.get('saved') ?? undefined, deleted: params.get('deleted') ?? undefined };
  const q = useApi<Paged<BirthProfile>>('/birth-profiles?limit=50');
  return <QueryView q={q} skeleton={LIST_SKELETON}>{(d) => <Body d={d} sp={sp} />}</QueryView>;
}

function Body({ d, sp }: { d: Paged<BirthProfile>; sp: { saved?: string; deleted?: string } }) {
  return (
    <>
      {sp.saved && <div className="mb-5"><Alert tone="success">Birth profile saved.</Alert></div>}
      {sp.deleted && <div className="mb-5"><Alert tone="info">Birth profile deleted.</Alert></div>}
      {d.items.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {d.items.map((p) => (
            <Link key={p._id} href={`/account/profiles/${p._id}`} className="group rounded-[var(--radius-card)] border border-line bg-surface p-5 hover:border-ink-900/25">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-xl text-ink-900 group-hover:bg-primary-500" aria-hidden>✦</span>
                  <div>
                    <p className="font-display text-lg font-semibold text-ink-900">{p.profileName}</p>
                    <p className="text-sm text-ink-600">{relationshipLabel(p.relationship)}</p>
                  </div>
                </div>
                {p.isDefault && <Badge tone="primary">Default</Badge>}
              </div>
              <dl className="mt-4 space-y-1.5 text-sm text-ink-800">
                <div className="flex items-center gap-2"><Clock size={15} className="text-ink-600" aria-hidden /><dt className="sr-only">Born</dt><dd>{formatDate(p.birthDetails.dateOfBirth)}{p.birthDetails.localTime ? `, ${p.birthDetails.localTime.slice(0, 5)}` : ''}{p.birthDetails.timeAccuracy !== 'known' && <span className="text-ink-600"> ({p.birthDetails.timeAccuracy})</span>}</dd></div>
                <div className="flex items-center gap-2"><MapPin size={15} className="text-ink-600" aria-hidden /><dt className="sr-only">Place</dt><dd>{[p.birthPlace.city, p.birthPlace.state, p.birthPlace.countryCode].filter(Boolean).join(', ')}</dd></div>
              </dl>
            </Link>
          ))}
        </div>
      ) : (
        <Card><EmptyState title="No birth profiles yet" description="Add birth details for yourself and family. Astrologers use them to read the chart." action={<RequirePermission module="APP_BIRTH_PROFILES" action="WRITE" fallback={null}><ButtonLink href="/account/profiles/new">Add profile</ButtonLink></RequirePermission>} /></Card>
      )}
    </>
  );
}
