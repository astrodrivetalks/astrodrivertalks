import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { getHoroscopes, getSigns, safe, SIGN_GLYPH } from '@/lib/site/data';
import { PageHero } from '@/components/site/section';
import { EmptyState, Skeleton } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';

export const metadata: Metadata = { title: 'Daily horoscope', description: "Today's rasi palan for all twelve signs." };

async function HoroscopePageContent() {
  const [signs, h] = await Promise.all([safe(() => getSigns()), safe(() => getHoroscopes())]);
  const bySign = new Map(h?.items.map((x) => [x.signCode, x]));
  return (
    <main>
      <PageHero eyebrow={h?.date ? formatDate(h.date) : 'Today'} title="Daily rasi palan">
        Choose your moon sign (rasi) for today&apos;s reading on career, money, relationships and wellbeing.
      </PageHero>
      <div className="mx-auto w-full max-w-6xl px-5 py-10">
        {signs?.length ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {signs.map((s) => {
              const r = bySign.get(s.code);
              return (
                <Link key={s.code} href={`/horoscope/${s.code}`} className="group flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 hover:border-ink-900/25 hover:shadow-[0_12px_30px_-18px_rgba(23,22,19,0.35)]">
                  <div className="flex items-center gap-4">
                    <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-3xl text-ink-900 group-hover:bg-primary-500" aria-hidden>{SIGN_GLYPH[s.code]}</span>
                    <div>
                      <p className="font-display text-lg font-semibold text-ink-900">{s.name} <span className="text-sm font-normal text-ink-600">· {s.translations.ta}</span></p>
                      <p className="text-xs text-ink-600">{s.westernName} · {humanize(s.element)}</p>
                    </div>
                  </div>
                  <p className="mt-4 line-clamp-3 flex-1 text-sm leading-relaxed text-ink-800">{r?.content.overall ?? 'Reading coming soon.'}</p>
                  <span className="mt-4 text-sm font-semibold text-ink-900 underline-offset-4 group-hover:underline">Read more</span>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[var(--radius-card)] border border-line bg-surface"><EmptyState title="Horoscopes are unavailable" description="Please try again in a moment." /></div>
        )}
      </div>
    </main>
  );
}

export default function HoroscopePage() {
  return (
    <Suspense fallback={<div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-4 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-48" />)}</div>}>
      <HoroscopePageContent />
    </Suspense>
  );
}
