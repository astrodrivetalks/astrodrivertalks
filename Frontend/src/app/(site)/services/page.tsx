import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getServices, safe } from '@/lib/site/data';
import { PageHero } from '@/components/site/section';
import { ButtonLink, EmptyState, Skeleton } from '@/components/ui';
import { formatMoney, humanize } from '@/lib/format';

export const metadata: Metadata = { title: 'Services' };

async function ServicesPageContent() {
  const services = await safe(() => getServices());
  return (
    <main>
      <PageHero eyebrow="Services" title="Reports and consultations">Fixed-price reports and sessions from our astrologers.</PageHero>
      <div className="mx-auto w-full max-w-6xl px-5 py-10">
        {services?.length ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => (
              <div key={s._id} className="flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-6">
                <span className="w-fit rounded-full bg-primary-100 px-2.5 py-1 text-xs font-semibold text-ink-900">{humanize(s.category)}</span>
                <h2 className="mt-4 font-display text-xl font-semibold text-ink-900">{s.name}</h2>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-ink-600">{s.description}</p>
                <div className="mt-6 flex items-end justify-between">
                  <div>
                    <p className="font-ui text-2xl font-semibold text-ink-900 tabular">{formatMoney(s.priceMinor)}</p>
                    {s.durationMinutes ? <p className="text-xs text-ink-600">{s.durationMinutes} minutes</p> : null}
                  </div>
                  <ButtonLink href="/astrologers" variant="outline" size="sm">Choose astrologer</ButtonLink>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-[var(--radius-card)] border border-line bg-surface"><EmptyState title="No services listed yet" /></div>
        )}
      </div>
    </main>
  );
}

export default function ServicesPage() {
  return (
    <Suspense fallback={<div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-5 px-5 py-16 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56" />)}</div>}>
      <ServicesPageContent />
    </Suspense>
  );
}
