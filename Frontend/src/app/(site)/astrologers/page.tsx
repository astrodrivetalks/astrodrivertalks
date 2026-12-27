import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { getAstrologers, SPECIALIZATIONS, type AstrologerQuery } from '@/lib/site/data';
import { AstrologerCard } from '@/components/site/astrologer-card';
import { PageHero } from '@/components/site/section';
import { ButtonLink, EmptyState, Skeleton } from '@/components/ui';
import { humanize, LANGUAGE_NAMES } from '@/lib/format';

export const metadata: Metadata = { title: 'Astrologers', description: 'Compare verified astrologers by rating, language, speciality and price.' };

const sel = 'h-11 rounded-full border border-line bg-surface px-4 text-sm text-ink-900 focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none';

async function Results({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const one = (k: string) => (typeof raw[k] === 'string' ? (raw[k] as string) : undefined);
  const q: AstrologerQuery = { q: one('q'), specialization: one('specialization'), language: one('language'), type: one('type'), online: one('online'), sort: one('sort'), page: one('page') };
  const data = await getAstrologers(q);
  const page = Number(q.page ?? 1);
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const href = (p: number) => `/astrologers?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), page: String(p) } as Record<string, string>)}`;

  return (
    <>
      <form className="mb-8 flex flex-wrap items-center gap-2 rounded-[var(--radius-card)] border border-line bg-surface p-3" role="search">
        <div className="flex h-11 min-w-56 flex-1 items-center gap-2 rounded-full border border-line px-4 focus-within:border-ink-900 focus-within:ring-2 focus-within:ring-primary-300">
          <Search size={16} className="text-ink-600" aria-hidden />
          <label htmlFor="q" className="sr-only">Search</label>
          <input id="q" name="q" defaultValue={q.q} placeholder="Name, speciality, city…" className="min-w-0 flex-1 bg-transparent text-sm focus:outline-none" />
        </div>
        <label className="sr-only" htmlFor="specialization">Speciality</label>
        <select id="specialization" name="specialization" defaultValue={q.specialization ?? ''} className={sel}>
          <option value="">All specialities</option>
          {SPECIALIZATIONS.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
        </select>
        <label className="sr-only" htmlFor="language">Language</label>
        <select id="language" name="language" defaultValue={q.language ?? ''} className={sel}>
          <option value="">Any language</option>
          {Object.entries(LANGUAGE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <label className="sr-only" htmlFor="type">Mode</label>
        <select id="type" name="type" defaultValue={q.type ?? ''} className={sel}>
          <option value="">Chat, call or video</option>
          <option value="chat">Chat</option><option value="audio">Call</option><option value="video">Video</option>
        </select>
        <label className="sr-only" htmlFor="sort">Sort</label>
        <select id="sort" name="sort" defaultValue={q.sort ?? ''} className={sel}>
          <option value="">Recommended</option>
          <option value="rating">Highest rated</option><option value="experience">Most experienced</option>
          <option value="price_low">Price: low to high</option><option value="price_high">Price: high to low</option>
        </select>
        <label className="flex h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm text-ink-900 has-checked:border-ink-900 has-checked:bg-primary-100">
          <input type="checkbox" name="online" value="true" defaultChecked={q.online === 'true'} className="accent-ink-900" /> Online now
        </label>
        <button className="flex h-11 items-center gap-2 rounded-full bg-ink-900 px-5 text-sm font-semibold text-white hover:bg-ink-800"><SlidersHorizontal size={16} aria-hidden /> Apply</button>
      </form>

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
            <Link key={p} href={href(p)} aria-current={p === page ? 'page' : undefined} className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold ${p === page ? 'bg-ink-900 text-white' : 'border border-line bg-surface text-ink-900 hover:bg-fundo'}`}>{p}</Link>
          ))}
        </nav>
      )}
    </>
  );
}

export default function AstrologersPage({ searchParams }: PageProps<'/astrologers'>) {
  return (
    <main>
      <PageHero eyebrow="Consult" title="Find your astrologer">
        Verified experts in Vedic, KP, numerology, tarot and vastu. Pay per minute from your wallet.
      </PageHero>
      <div className="mx-auto w-full max-w-6xl px-5 py-10">
        <Suspense fallback={<><Skeleton className="mb-8 h-[68px]" /><div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-80" />)}</div></>}>
          <Results searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}
