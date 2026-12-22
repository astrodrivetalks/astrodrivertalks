import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { BadgeCheck, ChevronLeft, MapPin } from 'lucide-react';
import { getAstrologer, type PublicAstrologer } from '@/lib/site/data';
import { getCurrentUser } from '@/lib/auth';
import { getAccessToken } from '@/lib/session';
import { api, type Paged } from '@/lib/api/client';
import { Avatar, Badge, ButtonLink, Card, Skeleton, Stars } from '@/components/ui';
import { formatDate, formatMoney, humanize, LANGUAGE_NAMES } from '@/lib/format';
import { BookingForm } from './booking-form';

async function load(slug: string) {
  const d = await getAstrologer(slug);
  if (!d) notFound();
  return d;
}

export async function generateMetadata({ params }: PageProps<'/astrologers/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const d = await getAstrologer(slug).catch(() => null);
  return d ? { title: d.astrologer.displayName, description: d.astrologer.headline } : { title: 'Astrologer' };
}

/** Earliest bookable slot (30 min from now) as IST wall-clock for <input type="datetime-local">. */
function earliestSlotIST() {
  return new Date(Date.now() + (30 + 330) * 60_000).toISOString().slice(0, 16);
}

async function Booking({ a }: { a: PublicAstrologer }) {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-ink-600">Sign in to book a session. New customers get bonus credit on their first recharge.</p>
        <ButtonLink href={`/login?next=/astrologers/${a.slug}`} className="w-full">Sign in to book</ButtonLink>
        <ButtonLink href={`/register?next=/astrologers/${a.slug}`} variant="outline" className="w-full">Create an account</ButtonLink>
      </div>
    );
  }
  if (user.userType !== 'customer') return <p className="text-sm text-ink-600">Bookings are available for customer accounts.</p>;
  const token = await getAccessToken();
  const [wallet, profiles] = await Promise.all([
    api<{ totalMinor: number }>('/me/wallet', { token, cache: 'no-store' }),
    api<Paged<{ _id: string; profileName: string; isDefault: boolean }>>('/birth-profiles?limit=50', { token, cache: 'no-store' }).catch(() => ({ items: [] })),
  ]);
  const minScheduleAt = earliestSlotIST();
  return <BookingForm minScheduleAt={minScheduleAt} astrologer={{ id: a._id, isOnline: a.isOnline, rates: a.rates, availability: a.availability }} walletMinor={wallet.totalMinor} profiles={profiles.items.map((p) => ({ id: p._id, name: p.profileName, isDefault: p.isDefault }))} />;
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { astrologer: a, reviews } = await load(slug);
  const modes = (['chat', 'audio', 'video'] as const).filter((t) => a.availability[t] && a.rates[t] > 0);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <Link href="/astrologers" className="inline-flex items-center gap-1 text-sm font-medium text-ink-800 hover:text-ink-900"><ChevronLeft size={16} /> All astrologers</Link>
        <Card className="overflow-hidden">
          <div className="h-24 bg-primary-100" aria-hidden />
          <div className="-mt-12 px-6 pb-6">
            <div className="rounded-full border-4 border-surface bg-surface w-fit"><Avatar name={a.displayName} size={96} online={a.isOnline} /></div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-ink-900">{a.displayName}</h1>
              <BadgeCheck size={22} className="text-success" aria-label="Verified" />
              {a.isOnline ? <Badge tone="success">Online</Badge> : <Badge>Offline</Badge>}
            </div>
            <p className="mt-1 text-ink-600">{a.headline}</p>
            <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                ['Rating', <Stars key="r" value={a.rating} />, `${a.reviewCount} reviews`],
                ['Experience', `${a.experienceYears} years`, ''],
                ['Sessions', a.consultationCount.toLocaleString('en-IN'), 'completed'],
                ['Languages', a.languages.map((l) => LANGUAGE_NAMES[l] ?? l).join(', '), ''],
              ].map(([k, v, s]) => (
                <div key={String(k)} className="rounded-2xl bg-fundo p-4">
                  <dt className="text-xs text-ink-600">{k}</dt>
                  <dd className="mt-1 font-ui text-base font-semibold text-ink-900">{v}</dd>
                  {s && <dd className="text-xs text-ink-600">{s}</dd>}
                </div>
              ))}
            </dl>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-xl font-semibold text-ink-900">About</h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-ink-800">{a.bio || a.headline}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            {a.specializations.map((s) => <span key={s} className="rounded-full bg-primary-100 px-3 py-1 text-sm font-medium text-ink-900">{humanize(s)}</span>)}
          </div>
          {a.city && <p className="mt-5 flex items-center gap-1.5 text-sm text-ink-600"><MapPin size={16} aria-hidden /> {a.city}</p>}
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-xl font-semibold text-ink-900">Reviews</h2>
          {reviews.length ? (
            <ul className="mt-4 divide-y divide-line">
              {reviews.map((r) => (
                <li key={r._id} className="py-4">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-ink-900">{r.customerName ?? 'Customer'}</p>
                    <span className="text-sm text-warning" aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}<span className="text-line">{'★'.repeat(5 - r.rating)}</span></span>
                  </div>
                  {r.comment && <p className="mt-1.5 text-sm text-ink-800">{r.comment}</p>}
                  <p className="mt-1 text-xs text-ink-600">{formatDate(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-ink-600">No reviews yet.</p>}
        </Card>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="p-6">
          <h2 className="font-display text-xl font-semibold text-ink-900">Book a session</h2>
          <ul className="mt-4 mb-5 grid grid-cols-3 gap-2 text-center">
            {(['chat', 'audio', 'video'] as const).map((t) => (
              <li key={t} className={`rounded-2xl border p-3 ${modes.includes(t) ? 'border-line' : 'border-dashed border-line opacity-50'}`}>
                <p className="text-xs text-ink-600">{t === 'audio' ? 'Call' : humanize(t)}</p>
                <p className="font-ui text-sm font-semibold text-ink-900 tabular">{modes.includes(t) ? `${formatMoney(a.rates[t])}` : '—'}</p>
                <p className="text-[10px] text-ink-600">{modes.includes(t) ? 'per min' : 'n/a'}</p>
              </li>
            ))}
          </ul>
          <Suspense fallback={<Skeleton className="h-64" />}>
            <Booking a={a} />
          </Suspense>
        </Card>
      </aside>
    </div>
  );
}

export default function AstrologerPage({ params }: PageProps<'/astrologers/[slug]'>) {
  return (
    <main>
      <Suspense fallback={<div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1fr_380px]"><Skeleton className="h-96" /><Skeleton className="h-96" /></div>}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}
