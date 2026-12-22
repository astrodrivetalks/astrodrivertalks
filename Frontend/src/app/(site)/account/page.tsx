import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ArrowRight, CalendarClock, Orbit, Plus } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { authedApi } from '@/lib/api/authed';
import type { Paged } from '@/lib/api/client';
import type { BirthProfile, MyConsultation, WalletSummary } from '@/lib/account/types';
import { AccountTitle } from '@/components/site/account-title';
import { Avatar, ButtonLink, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { formatDateTime, formatMoney, humanize } from '@/lib/format';

export const metadata: Metadata = { title: 'My account' };

async function Overview() {
  const [user, wallet, cons, profiles] = await Promise.all([
    getCurrentUser(),
    authedApi<WalletSummary>('/me/wallet', {}, '/account'),
    authedApi<Paged<MyConsultation>>('/me/consultations?limit=20', {}, '/account'),
    authedApi<Paged<BirthProfile>>('/birth-profiles?limit=3', {}, '/account'),
  ]);
  const upcoming = cons.items.filter((c) => ['requested', 'confirmed', 'in_progress'].includes(c.status));
  const completed = cons.items.filter((c) => c.status === 'completed').length;

  return (
    <>
      <AccountTitle title={`Vanakkam, ${user?.name.split(' ')[0]}`} sub="Your wallet, sessions and birth charts in one place." />
      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-[var(--radius-card)] bg-ink-900 p-6 text-white md:col-span-2">
          <p className="text-sm text-white/70">Wallet balance</p>
          <p className="mt-1 font-ui text-4xl font-semibold tabular">{formatMoney(wallet.totalMinor)}</p>
          <p className="mt-2 text-sm text-white/70">
            Cash <span className="font-semibold text-white tabular">{formatMoney(wallet.balanceMinor)}</span> · Bonus <span className="font-semibold text-primary-400 tabular">{formatMoney(wallet.bonusMinor)}</span>
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <ButtonLink href="/account/wallet"><Plus size={16} aria-hidden /> Add money</ButtonLink>
            <ButtonLink href="/astrologers?online=true" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10">Consult now</ButtonLink>
          </div>
        </div>
        <Card className="flex flex-col justify-between p-6">
          <div>
            <p className="text-sm text-ink-600">Sessions</p>
            <p className="mt-1 font-ui text-4xl font-semibold text-ink-900 tabular">{cons.total}</p>
            <p className="mt-2 text-sm text-ink-600"><span className="font-semibold text-success">{completed} completed</span> · {upcoming.length} upcoming</p>
          </div>
          <Link href="/account/consultations" className="mt-4 flex items-center gap-1 text-sm font-semibold text-ink-900 hover:underline">View history <ArrowRight size={16} aria-hidden /></Link>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900"><CalendarClock size={18} aria-hidden /> Upcoming</h2>
            <Link href="/account/consultations" className="text-sm font-semibold underline underline-offset-4">All</Link>
          </div>
          {upcoming.length ? (
            <ul className="space-y-2">
              {upcoming.slice(0, 4).map((c) => (
                <li key={c._id} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                  <Avatar name={c.astrologerId?.displayName} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink-900">{c.astrologerId?.displayName ?? 'Astrologer'}</p>
                    <p className="text-xs text-ink-600">{humanize(c.type)} · {c.durationMinutes} min · {c.scheduledAt ? formatDateTime(c.scheduledAt) : 'Start now'}</p>
                  </div>
                  <StatusBadge value={c.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing booked" description="Find an astrologer who is online now." action={<ButtonLink href="/astrologers" size="sm">Browse astrologers</ButtonLink>} />
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900"><Orbit size={18} aria-hidden /> Birth profiles</h2>
            <Link href="/account/profiles" className="text-sm font-semibold underline underline-offset-4">Manage</Link>
          </div>
          {profiles.items.length ? (
            <ul className="space-y-2">
              {profiles.items.map((p) => (
                <li key={p._id}>
                  <Link href={`/account/profiles/${p._id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3 hover:bg-fundo">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-100 font-display text-ink-900" aria-hidden>✦</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink-900">{p.profileName} {p.isDefault && <span className="ml-1 text-xs font-medium text-ink-600">· Default</span>}</p>
                      <p className="text-xs text-ink-600">{humanize(p.relationship)} · {p.birthDetails.dateOfBirth} · {p.birthPlace.city}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No birth profiles yet" description="Add your birth details so astrologers can read your chart." action={<ButtonLink href="/account/profiles/new" size="sm">Add profile</ButtonLink>} />
          )}
        </Card>
      </div>
    </>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<div className="space-y-5"><Skeleton className="h-12 w-72" /><Skeleton className="h-48" /><Skeleton className="h-64" /></div>}>
      <Overview />
    </Suspense>
  );
}
