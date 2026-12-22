import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Clock, MapPin, Plus } from 'lucide-react';
import { authedApi } from '@/lib/api/authed';
import type { Paged } from '@/lib/api/client';
import type { BirthProfile } from '@/lib/account/types';
import { AccountTitle } from '@/components/site/account-title';
import { Alert, Badge, ButtonLink, Card, EmptyState, Skeleton } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';

export const metadata: Metadata = { title: 'Birth profiles' };

async function List({ searchParams }: { searchParams: Promise<{ saved?: string; deleted?: string }> }) {
  const sp = await searchParams;
  const d = await authedApi<Paged<BirthProfile>>('/birth-profiles?limit=50', {}, '/account/profiles');
  return (
    <>
      {sp.saved && <div className="mb-5"><Alert tone="success">Birth profile saved.</Alert></div>}
      {sp.deleted && <div className="mb-5"><Alert tone="info">Birth profile deleted.</Alert></div>}
      {d.items.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {d.items.map((p) => (
            <Link key={p._id} href={`/account/profiles/${p._id}`} className="group rounded-[var(--radius-card)] border border-line bg-surface p-5 hover:border-ink-900/25">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-100 text-xl text-ink-900 group-hover:bg-primary-500" aria-hidden>✦</span>
                  <div>
                    <p className="font-display text-lg font-semibold text-ink-900">{p.profileName}</p>
                    <p className="text-sm text-ink-600">{humanize(p.relationship)}</p>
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
        <Card><EmptyState title="No birth profiles yet" description="Add birth details for yourself and family. Astrologers use them to read the chart." action={<ButtonLink href="/account/profiles/new">Add profile</ButtonLink>} /></Card>
      )}
    </>
  );
}

export default function ProfilesPage({ searchParams }: PageProps<'/account/profiles'>) {
  return (
    <>
      <AccountTitle title="Birth profiles" sub="Kept private. Shared with an astrologer only when you choose." action={<ButtonLink href="/account/profiles/new" size="sm"><Plus size={16} aria-hidden /> Add profile</ButtonLink>} />
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>}>
        <List searchParams={searchParams as Promise<{ saved?: string; deleted?: string }>} />
      </Suspense>
    </>
  );
}
