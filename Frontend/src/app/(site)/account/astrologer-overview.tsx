'use client';

import Link from 'next/link';
import { useEffect, type ReactNode } from 'react';
import { ArrowRight, Banknote, CalendarClock, Star } from 'lucide-react';
import { NoProfile, ProfileNotice } from '@/components/astrologer/profile-notice';
import { OnlineSwitch } from '@/components/astrologer/online-switch';
import { QueryView } from '@/components/session/query-view';
import { useSession } from '@/components/session/session-provider';
import { AccountTitle } from '@/components/site/account-title';
import { Avatar, ButtonLink, Card, EmptyState, Skeleton, Stars, StatusBadge } from '@/components/ui';
import type { AstrologerProfile, Earnings, MyConsultation, MyReviews } from '@/lib/account/types';
import type { Paged } from '@/lib/api/errors';
import { useApi } from '@/lib/api/use-api';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

const MODE = { chat: 'Chat', audio: 'Call', video: 'Video' };
const CARD = <Skeleton className="h-44" />;
const LIST = <Skeleton className="h-64" />;
const isToday = (v?: string) => !v || formatDate(v) === formatDate(new Date());

/** An astrologer's home: online status, today's work, income and what customers say. Sections follow the role's permissions. */
export function AstrologerOverview() {
  const { user } = useSession();
  const show = { profile: can(user, 'APP_ASTRO_PROFILE', 'READ'), cons: can(user, 'APP_CONSULTATIONS', 'READ'), earnings: can(user, 'APP_ASTRO_EARNINGS', 'READ'), reviews: can(user, 'APP_ASTRO_REVIEWS', 'READ') };
  const profiles = useApi<AstrologerProfile[]>(show.profile ? '/me/astrologer/profiles' : null);
  const upcoming = useApi<Paged<MyConsultation>>(show.cons ? '/me/consultations?as=astrologer&view=upcoming&limit=20' : null);
  const earnings = useApi<Earnings>(show.earnings ? '/me/astrologer/earnings' : null);
  const reviews = useApi<MyReviews>(show.reviews ? '/me/astrologer/reviews?limit=3' : null);

  // A customer who books "now" is waiting, so new sessions show up without reloading the page.
  const { reload } = upcoming;
  useEffect(() => {
    if (!show.cons) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') reload(); }, 20_000);
    return () => clearInterval(t);
  }, [reload, show.cons]);

  return (
    <>
      <AccountTitle title={`Vanakkam, ${user?.name.split(' ')[0]}`} sub="Your sessions, earnings and reviews in one place." />
      {!Object.values(show).some(Boolean) && <Card><EmptyState title="Nothing to show here yet" description="Your role doesn’t include any account sections. Ask an administrator if you think this is wrong." /></Card>}
      {show.profile && <QueryView q={profiles} skeleton={CARD}>{(list) => (list.length ? <>{list.map((p) => <StatusCard key={p._id} p={p} named={list.length > 1} />)}</> : <NoProfile />)}</QueryView>}

      <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {show.cons && <Stat icon={<CalendarClock size={18} aria-hidden />} label="To do today" href="/account/consultations" link="All sessions" q={upcoming}>
          {(d) => ({ value: d.items.filter((c) => isToday(c.scheduledAt)).length, note: `${d.total} upcoming in total` })}
        </Stat>}
        {show.earnings && <Stat icon={<Banknote size={18} aria-hidden />} label="Earned this month" href="/account/earnings" link="Earnings" q={earnings}>
          {(d) => ({ value: formatMoney(d.thisMonth.netMinor), note: `${d.thisMonth.sessions} ${d.thisMonth.sessions === 1 ? 'session' : 'sessions'}, after commission` })}
        </Stat>}
        {show.reviews && <Stat icon={<Star size={18} aria-hidden />} label="Rating" href="/account/reviews" link="All reviews" q={reviews}>
          {(d) => ({ value: d.total ? d.average.toFixed(1) : 'New', note: `${d.total} ${d.total === 1 ? 'review' : 'reviews'}` })}
        </Stat>}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        {show.cons && <Panel title="Upcoming sessions" href="/account/consultations">
          <QueryView q={upcoming} skeleton={LIST}>{(d) => <Sessions items={d.items.slice(0, 5)} canJoin={can(user, 'APP_CONSULTATIONS', 'WRITE')} />}</QueryView>
        </Panel>}
        {show.reviews && <Panel title="Latest reviews" href="/account/reviews">
          <QueryView q={reviews} skeleton={LIST}>{(d) => (d.items.length ? (
            <ul className="space-y-2">
              {d.items.map((r) => (
                <li key={r._id} className="rounded-2xl border border-line p-3">
                  <p className="flex items-center justify-between gap-3 text-sm"><span className="flex items-center gap-2.5 font-semibold text-ink-900"><Avatar name={r.customerName ?? 'Customer'} photo={r.customerPhotoUrl} size={32} />{r.customerName ?? 'Customer'}</span><Stars value={r.rating} /></p>
                  {r.comment && <p className="mt-1 line-clamp-2 text-sm text-ink-800">{r.comment}</p>}
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No reviews yet" description="Customers can leave one after a completed session." />)}</QueryView>
        </Panel>}
      </div>
    </>
  );
}

function StatusCard({ p, named }: { p: AstrologerProfile; named: boolean }) {
  return (
    <>
      <ProfileNotice p={p} />
      <div className="mb-3 flex flex-wrap items-center justify-between gap-5 rounded-[var(--radius-card)] bg-ink-900 p-6 text-white">
        <div>
          {named && <p className="mb-2 text-sm font-semibold text-primary-400">{p.displayName}</p>}
          <OnlineSwitch p={p} />
          <p className="mt-2 max-w-md text-sm text-white/70">{p.isOnline ? 'Customers can start a session with you right now. Go offline when you take a break.' : 'Customers can only schedule a session for later. Go online to take sessions now.'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/account/my-profile">Edit profile</ButtonLink>
          {p.status === 'approved' && <ButtonLink href={`/astrologers/${p.slug}`} variant="outline" className="border-white/20 bg-transparent text-white hover:bg-white/10">View public page</ButtonLink>}
        </div>
      </div>
    </>
  );
}

function Stat<T>({ icon, label, href, link, q, children }: { icon: ReactNode; label: string; href: string; link: string; q: ReturnType<typeof useApi<T>>; children: (d: T) => { value: ReactNode; note: string } }) {
  return (
    <QueryView q={q} skeleton={CARD}>
      {(d) => {
        const { value, note } = children(d);
        return (
          <Card className="flex flex-col justify-between p-6">
            <div>
              <p className="flex items-center gap-2 text-sm text-ink-600">{icon} {label}</p>
              <p className="mt-1 font-ui text-3xl font-semibold text-ink-900 tabular">{value}</p>
              <p className="mt-1 text-sm text-ink-600">{note}</p>
            </div>
            <Link href={href} className="mt-4 flex items-center gap-1 text-sm font-semibold text-ink-900 hover:underline">{link} <ArrowRight size={16} aria-hidden /></Link>
          </Card>
        );
      }}
    </QueryView>
  );
}

const Panel = ({ title, href, children }: { title: string; href: string; children: ReactNode }) => (
  <Card className="p-6">
    <div className="mb-4 flex items-center justify-between">
      <h2 className="font-display text-lg font-semibold text-ink-900">{title}</h2>
      <Link href={href} className="text-sm font-semibold underline underline-offset-4">All</Link>
    </div>
    {children}
  </Card>
);

function Sessions({ items, canJoin }: { items: MyConsultation[]; canJoin: boolean }) {
  if (!items.length) return <EmptyState title="Nothing booked" description="New bookings from customers appear here." />;
  return (
    <ul className="space-y-2">
      {items.map((c) => (
        <li key={c._id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3">
          <Avatar name={c.customerId?.name ?? 'Customer'} photo={c.customerId?.photoUrl} size={40} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-semibold text-ink-900">{c.customerId?.name ?? 'Customer'}</p>
            <p className="text-xs text-ink-600">{MODE[c.type]} · {c.durationMinutes} min · {c.scheduledAt ? formatDateTime(c.scheduledAt) : 'Waiting now'}</p>
          </div>
          <StatusBadge value={c.status} />
          <ButtonLink href={`/account/consultations/${c._id}`} size="sm" variant={c.scheduledAt && c.status !== 'in_progress' ? 'outline' : 'primary'}>{canJoin && (!c.scheduledAt || c.status === 'in_progress') ? 'Join' : 'Open'}</ButtonLink>
        </li>
      ))}
    </ul>
  );
}
