'use client';

import Link from 'next/link';
import { ArrowRight, CalendarClock, Orbit, Plus } from 'lucide-react';
import { useSession } from '@/components/session/session-provider';
import { PhotoEditor } from '@/components/photo-editor';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { Paged } from '@/lib/api/errors';
import { relationshipLabel } from '@/lib/account/relationships';
import type { BirthProfile, MyConsultation, WalletSummary } from '@/lib/account/types';
import { AccountTitle } from '@/components/site/account-title';
import { Avatar, ButtonLink, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { formatDateTime, formatMoney, humanize } from '@/lib/format';
import { RequirePermission } from '@/components/session/require-permission';
import { can } from '@/lib/permissions';

const SKELETON = <div className="space-y-5"><Skeleton className="h-12 w-72" /><Skeleton className="h-48" /><Skeleton className="h-64" /></div>;

export function Overview() {
  const { user } = useSession();
  // Only load the sections this user's role allows; the rest are left out of the page.
  const show = { wallet: can(user, 'APP_WALLET', 'READ'), cons: can(user, 'APP_CONSULTATIONS', 'READ'), profiles: can(user, 'APP_BIRTH_PROFILES', 'READ') };
  const w = useApi<WalletSummary>(show.wallet ? '/me/wallet' : null);
  const c = useApi<Paged<MyConsultation>>(show.cons ? '/me/consultations?limit=20' : null);
  const p = useApi<Paged<BirthProfile>>(show.profiles ? '/birth-profiles?limit=3' : null);
  const ready = (!show.wallet || w.data) && (!show.cons || c.data) && (!show.profiles || p.data);
  const all = ready ? { wallet: w.data, cons: c.data, profiles: p.data } : undefined;
  const q = { data: all, error: w.error ?? c.error ?? p.error, loading: !all, reload: () => { w.reload(); c.reload(); p.reload(); } };
  if (!show.wallet && !show.cons && !show.profiles) {
    return (
      <>
        <AccountTitle title={`Vanakkam, ${user?.name.split(' ')[0]}`} sub="Your account" />
        <Card><EmptyState title="Nothing to show here yet" description="Your role doesn’t include any account sections. Ask an administrator if you think this is wrong." /></Card>
      </>
    );
  }
  return <QueryView q={q} skeleton={SKELETON}>{({ wallet, cons, profiles }) => <OverviewBody user={user} wallet={wallet} cons={cons} profiles={profiles} />}</QueryView>;
}

function OverviewBody({ user, wallet, cons, profiles }: { user: { name: string; photoUrl?: string } | null; wallet?: WalletSummary; cons?: Paged<MyConsultation>; profiles?: Paged<BirthProfile> }) {
  const otherName = (c: MyConsultation) => c.astrologerId?.displayName ?? 'Astrologer';
  const upcoming = (cons?.items ?? []).filter((c) => ['requested', 'confirmed', 'in_progress'].includes(c.status));
  const completed = (cons?.items ?? []).filter((c) => c.status === 'completed').length;

  return (
    <>
      <AccountTitle title={`Vanakkam, ${user?.name.split(' ')[0]}`} sub="Your wallet, sessions and birth charts in one place." />
      {user && <Card className="mb-5 p-5"><PhotoEditor path="/me/photo" name={user.name} photo={user.photoUrl} hint="Astrologers you book see this. The centre of the picture is used." /></Card>}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {wallet && <div className="rounded-[var(--radius-card)] bg-ink-900 p-6 text-white md:col-span-2">
          <p className="text-sm text-white/70">Wallet balance</p>
          <p className="mt-1 font-ui text-4xl font-semibold tabular">{formatMoney(wallet.totalMinor)}</p>
          <p className="mt-2 text-sm text-white/70">
            Cash <span className="font-semibold text-white tabular">{formatMoney(wallet.balanceMinor)}</span> · Bonus <span className="font-semibold text-primary-400 tabular">{formatMoney(wallet.bonusMinor)}</span>
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <RequirePermission module="APP_WALLET" action="WRITE" fallback={null}><ButtonLink href="/account/wallet"><Plus size={16} aria-hidden /> Add money</ButtonLink></RequirePermission>
            <RequirePermission module="APP_CONSULTATIONS" action="WRITE" fallback={null}><ButtonLink href="/astrologers?online=true" variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10">Consult now</ButtonLink></RequirePermission>
          </div>
        </div>}
        {cons && <Card className="flex flex-col justify-between p-6">
          <div>
            <p className="text-sm text-ink-600">Sessions</p>
            <p className="mt-1 font-ui text-4xl font-semibold text-ink-900 tabular">{cons.total}</p>
            <p className="mt-2 text-sm text-ink-600"><span className="font-semibold text-success">{completed} completed</span> · {upcoming.length} upcoming</p>
          </div>
          <Link href="/account/consultations" className="mt-4 flex items-center gap-1 text-sm font-semibold text-ink-900 hover:underline">View history <ArrowRight size={16} aria-hidden /></Link>
        </Card>}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {cons && <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-ink-900"><CalendarClock size={18} aria-hidden /> Upcoming</h2>
            <Link href="/account/consultations" className="text-sm font-semibold underline underline-offset-4">All</Link>
          </div>
          {upcoming.length ? (
            <ul className="space-y-2">
              {upcoming.slice(0, 4).map((c) => (
                <li key={c._id} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                  <Avatar name={otherName(c)} photo={c.astrologerId?.photoUrl} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink-900"><Link href={`/account/consultations/${c._id}`} className="hover:underline">{otherName(c)}</Link></p>
                    <p className="text-xs text-ink-600">{humanize(c.type)} · {c.durationMinutes} min · {c.scheduledAt ? formatDateTime(c.scheduledAt) : 'Start now'}</p>
                  </div>
                  <StatusBadge value={c.status} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="Nothing booked" description="Find an astrologer who is online now." action={<RequirePermission module="APP_CONSULTATIONS" action="WRITE" fallback={null}><ButtonLink href="/astrologers" size="sm">Browse astrologers</ButtonLink></RequirePermission>} />
          )}
        </Card>}

        {profiles && <Card className="p-6">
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
                      <p className="text-xs text-ink-600">{relationshipLabel(p.relationship)} · {p.birthDetails.dateOfBirth} · {p.birthPlace.city}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No birth profiles yet" description="Add your birth details so astrologers can read your chart." action={<RequirePermission module="APP_BIRTH_PROFILES" action="WRITE" fallback={null}><ButtonLink href="/account/profiles/new" size="sm">Add profile</ButtonLink></RequirePermission>} />
          )}
        </Card>}
      </div>
    </>
  );
}
