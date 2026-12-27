import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Briefcase, ChevronLeft, Heart, IndianRupee, Leaf } from 'lucide-react';
import { getHoroscopes, getSigns, load, SIGN_CODES, SIGN_GLYPH } from '@/lib/site/data';
import { RatingBar } from '@/components/site/rating-bar';
import { ButtonLink, Card, Skeleton } from '@/components/ui';
import { formatDate, humanize } from '@/lib/format';

export function generateStaticParams() {
  return SIGN_CODES.map((sign) => ({ sign }));
}

const WESTERN: Record<string, string> = {
  MESHA: 'Aries', VRISHABHA: 'Taurus', MITHUNA: 'Gemini', KARKA: 'Cancer', SIMHA: 'Leo', KANYA: 'Virgo',
  TULA: 'Libra', VRISCHIKA: 'Scorpio', DHANUS: 'Sagittarius', MAKARA: 'Capricorn', KUMBHA: 'Aquarius', MEENA: 'Pisces',
};

export async function generateMetadata({ params }: PageProps<'/horoscope/[sign]'>): Promise<Metadata> {
  const code = (await params).sign.toUpperCase();
  if (!WESTERN[code]) return { title: 'Horoscope' };
  const name = code[0] + code.slice(1).toLowerCase();
  return { title: `${name} (${WESTERN[code]}) horoscope today`, description: `Today's ${name} rasi palan: career, money, relationships and wellbeing.` };
}

async function SignContent({ params }: { params: Promise<{ sign: string }> }) {
  const { sign } = await params;
  const code = sign.toUpperCase();
  const [signs, h] = await Promise.all([load(() => getSigns()), load(() => getHoroscopes(code))]);
  const s = signs.find((x) => x.code === code);
  if (!s) notFound();
  const r = h.items[0];
  const idx = signs.indexOf(s);
  const prev = signs[(idx + signs.length - 1) % signs.length];
  const next = signs[(idx + 1) % signs.length];
  const SECTIONS = [
    { k: 'career', label: 'Career', icon: Briefcase },
    { k: 'finance', label: 'Money', icon: IndianRupee },
    { k: 'relationships', label: 'Relationships', icon: Heart },
    { k: 'wellbeing', label: 'Wellbeing', icon: Leaf },
  ] as const;

  return (
    <main>
      <div className="border-b border-line bg-primary-50">
        <div className="mx-auto w-full max-w-6xl px-5 py-10">
          <Link href="/horoscope" className="inline-flex items-center gap-1 text-sm font-medium text-ink-800 hover:text-ink-900"><ChevronLeft size={16} /> All signs</Link>
          <div className="mt-6 flex flex-wrap items-center gap-6">
            <span className="flex h-24 w-24 items-center justify-center rounded-[28px] bg-primary-500 text-5xl text-ink-900" aria-hidden>{SIGN_GLYPH[s.code]}</span>
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-ink-600 uppercase">{h.date ? formatDate(h.date) : 'Today'}</p>
              <h1 className="font-display text-4xl font-bold tracking-tight text-ink-900">{s.name} <span className="font-medium text-ink-600">{s.translations.ta}</span></h1>
              <p className="mt-1 text-ink-600">{s.westernName} · {humanize(s.element)} sign · ruled by {humanize(s.lordCode.toLowerCase())}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-6 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          {r ? (
            <>
              <Card className="p-6">
                <h2 className="font-display text-xl font-semibold text-ink-900">Overall</h2>
                <p className="mt-3 text-lg leading-relaxed text-ink-800">{r.content.overall}</p>
              </Card>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {SECTIONS.filter((x) => r.content[x.k]).map((x) => (
                  <Card key={x.k} className="p-5">
                    <p className="flex items-center gap-2 font-display font-semibold text-ink-900"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-100"><x.icon size={16} aria-hidden /></span>{x.label}</p>
                    <p className="mt-3 text-sm leading-relaxed text-ink-800">{r.content[x.k]}</p>
                  </Card>
                ))}
              </div>
            </>
          ) : (
            <Card className="p-6"><p className="text-ink-600">Today&apos;s reading for {s.name} is not published yet.</p></Card>
          )}
          <nav className="flex justify-between text-sm font-semibold" aria-label="Other signs">
            <Link href={`/horoscope/${prev.code}`} className="hover:underline">← {prev.name}</Link>
            <Link href={`/horoscope/${next.code}`} className="hover:underline">{next.name} →</Link>
          </nav>
        </div>
        <aside className="space-y-6">
          {r && (
            <Card className="space-y-4 p-6">
              <h2 className="font-display text-lg font-semibold text-ink-900">Today at a glance</h2>
              <RatingBar label="Overall" value={r.ratings?.overall} />
              <RatingBar label="Career" value={r.ratings?.career} />
              <RatingBar label="Money" value={r.ratings?.finance} />
              <RatingBar label="Relationships" value={r.ratings?.relationships} />
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="rounded-2xl bg-fundo p-3"><p className="text-xs text-ink-600">Lucky number</p><p className="font-ui text-xl font-semibold text-ink-900">{r.luckyNumber ?? '—'}</p></div>
                <div className="rounded-2xl bg-fundo p-3"><p className="text-xs text-ink-600">Lucky colour</p><p className="font-ui text-xl font-semibold text-ink-900">{r.luckyColor ?? '—'}</p></div>
              </div>
            </Card>
          )}
          <div className="rounded-[var(--radius-card)] bg-ink-900 p-6 text-white">
            <p className="font-display text-lg font-semibold">Want a personal reading?</p>
            <p className="mt-1.5 text-sm text-white/70">Daily horoscopes are general. An astrologer can read your own birth chart.</p>
            <ButtonLink href="/astrologers?online=true" className="mt-4 w-full">Talk to an astrologer</ButtonLink>
          </div>
        </aside>
      </div>
    </main>
  );
}

export default function SignPage({ params }: PageProps<'/horoscope/[sign]'>) {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-16"><Skeleton className="h-40" /><Skeleton className="h-72" /></div>}>
      <SignContent params={params} />
    </Suspense>
  );
}
