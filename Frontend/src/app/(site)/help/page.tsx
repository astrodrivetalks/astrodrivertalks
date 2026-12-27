import { Suspense } from 'react';
import type { Metadata } from 'next';
import { ArrowRight, LifeBuoy } from 'lucide-react';
import { getFaqs, safe } from '@/lib/site/data';
import { PageHero } from '@/components/site/section';
import { ButtonLink, Skeleton } from '@/components/ui';
import { humanize } from '@/lib/format';

export const metadata: Metadata = { title: 'Help centre' };

async function HelpPageContent() {
  const faqs = (await safe(() => getFaqs())) ?? [];
  const groups = Object.entries(Object.groupBy(faqs, (f) => f.category));
  return (
    <main>
      <PageHero eyebrow="Help" title="How can we help?">Answers about wallet, bookings, refunds and your account.</PageHero>
      <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-8">
          {groups.map(([cat, items]) => (
            <section key={cat}>
              <h2 className="mb-3 font-display text-xl font-semibold text-ink-900">{humanize(cat)}</h2>
              <div className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
                {items!.map((f) => (
                  <details key={f._id} className="group px-6 py-5">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink-900">
                      {f.question}<ArrowRight size={18} className="shrink-0 transition-transform group-open:rotate-90" aria-hidden />
                    </summary>
                    <p className="mt-3 text-sm leading-relaxed text-ink-600">{f.answer}</p>
                  </details>
                ))}
              </div>
            </section>
          ))}
          {!groups.length && <p className="text-ink-600">Help articles are unavailable right now.</p>}
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-[var(--radius-card)] bg-primary-100 p-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-500"><LifeBuoy size={20} aria-hidden /></span>
            <p className="mt-4 font-display text-lg font-semibold text-ink-900">Still need help?</p>
            <p className="mt-1 text-sm text-ink-800">Raise a ticket and our support team will reply in your account.</p>
            <ButtonLink href="/account/support" variant="dark" className="mt-4 w-full">Contact support</ButtonLink>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function HelpPage() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-6xl px-5 py-16"><Skeleton className="h-96" /></div>}>
      <HelpPageContent />
    </Suspense>
  );
}
