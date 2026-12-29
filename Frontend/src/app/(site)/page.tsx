import Link from 'next/link';
import { Suspense } from 'react';
import { ArrowRight, BadgeCheck, Lock, MessageCircle, Search, Sparkles, Wallet } from 'lucide-react';
import { getAstrologers, getBanners, getFaqs, getHoroscopes, getServices, getSigns, safe, SIGN_GLYPH } from '@/lib/site/data';
import { AstrologerCard } from '@/components/site/astrologer-card';
import { OnlineCount } from '@/components/site/online-status';
import { Section } from '@/components/site/section';
import { ButtonLink, Skeleton } from '@/components/ui';
import { formatDate, formatMoney, humanize } from '@/lib/format';

async function HomeContent() {
  const [hero, strip, astrologers, signs, horoscopes, services, faqs] = await Promise.all([
    safe(() => getBanners('home_hero')), safe(() => getBanners('home_strip')), safe(() => getAstrologers({ limit: '6' })),
    safe(() => getSigns()), safe(() => getHoroscopes()), safe(() => getServices()), safe(() => getFaqs()),
  ]);
  const h = hero?.[0];

  return (
    <main>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-line bg-primary-50">
        <div aria-hidden className="pointer-events-none absolute -top-40 -right-32 h-[520px] w-[520px] rounded-full bg-primary-300/50 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute right-24 bottom-10 hidden font-display text-[220px] leading-none text-primary-500/25 select-none lg:block">✦</div>
        <div className="relative mx-auto grid grid-cols-1 w-full max-w-6xl gap-12 px-5 py-20 lg:grid-cols-[1.25fr_1fr] lg:py-24">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-ink-900/10 bg-surface px-3 py-1 text-xs font-semibold text-ink-800">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden /> <span><OnlineCount items={(astrologers?.items ?? []).map(({ _id, isOnline }) => ({ _id, isOnline }))} /> astrologers online now</span>
            </span>
            <h1 className="mt-6 font-display text-5xl leading-[1.05] font-extrabold tracking-tight text-ink-900 md:text-6xl">
              {h?.title ?? 'Talk to trusted astrologers'}
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-600">
              {h?.subtitle ?? 'Verified experts in Vedic, KP, numerology and tarot. Chat or call in Tamil and English.'}
            </p>
            <form action="/astrologers" className="mt-8 flex max-w-xl items-center gap-2 rounded-full border border-line bg-surface p-1.5 shadow-[0_10px_30px_-20px_rgba(23,22,19,0.5)]" role="search">
              <Search size={18} className="ml-3 text-ink-600" aria-hidden />
              <label htmlFor="hero-q" className="sr-only">Search astrologers</label>
              <input id="hero-q" name="q" placeholder="Marriage, career, tarot, Tamil…" className="h-11 min-w-0 flex-1 bg-transparent text-sm text-ink-900 placeholder:text-ink-400 focus:outline-none" />
              <button className="h-11 rounded-full bg-ink-900 px-6 text-sm font-semibold text-white hover:bg-ink-800">Search</button>
            </form>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-ink-800">
              <span className="flex items-center gap-2"><BadgeCheck size={18} className="text-success" aria-hidden /> KYC-verified astrologers</span>
              <span className="flex items-center gap-2"><Lock size={18} aria-hidden /> Private and confidential</span>
              <span className="flex items-center gap-2"><Wallet size={18} aria-hidden /> Pay per minute from your wallet</span>
            </div>
          </div>

          {/* Today card */}
          <div className="self-center rounded-[28px] border border-ink-900/10 bg-surface p-6 shadow-[0_30px_60px_-35px_rgba(23,22,19,0.45)]">
            <div className="flex items-center justify-between">
              <p className="font-display text-lg font-semibold text-ink-900">Today&apos;s rasi palan</p>
              <span className="text-xs text-ink-600">{horoscopes?.date ? formatDate(horoscopes.date) : ''}</span>
            </div>
            <div className="mt-5 grid grid-cols-4 gap-2">
              {(signs ?? []).map((s) => (
                <Link key={s.code} href={`/horoscope/${s.code}`} className="flex flex-col items-center gap-1 rounded-2xl border border-line py-3 hover:border-ink-900 hover:bg-primary-50">
                  <span className="text-2xl text-ink-900" aria-hidden>{SIGN_GLYPH[s.code]}</span>
                  <span className="text-xs font-semibold text-ink-900">{s.name}</span>
                  <span className="text-[10px] text-ink-600">{s.translations.ta}</span>
                </Link>
              ))}
            </div>
            <ButtonLink href="/horoscope" variant="outline" className="mt-5 w-full">Read all horoscopes</ButtonLink>
          </div>
        </div>
      </section>

      {/* Promo strip */}
      {strip?.[0] && (
        <div className="mx-auto w-full max-w-6xl px-5 pt-10">
          <div className="flex flex-wrap items-center gap-5 rounded-[var(--radius-card)] bg-ink-900 px-6 py-5 text-white">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-500 text-ink-900"><Sparkles size={20} aria-hidden /></span>
            <div className="flex-1">
              <p className="font-display text-lg font-semibold">{strip[0].title}</p>
              {strip[0].subtitle && <p className="text-sm text-white/70">{strip[0].subtitle}</p>}
            </div>
            {strip[0].ctaUrl && <ButtonLink href={strip[0].ctaUrl}>{strip[0].ctaLabel ?? 'Learn more'}</ButtonLink>}
          </div>
        </div>
      )}

      {/* Astrologers */}
      <Section id="astro" eyebrow="Consult" title="Astrologers you can talk to today" more={{ href: '/astrologers', label: 'See all astrologers' }}>
        {astrologers?.items.length ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {astrologers.items.map((a) => <AstrologerCard key={a._id} a={a} />)}
          </div>
        ) : (
          <p className="rounded-2xl border border-line bg-surface p-6 text-ink-600">Astrologers will appear here once the service is reachable.</p>
        )}
      </Section>

      {/* How it works */}
      <Section id="how" eyebrow="How it works" title="Guidance in three steps">
        <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {[
            { icon: Wallet, t: 'Add money to your wallet', d: 'Recharge securely. Promo codes add bonus credit that is spent first.' },
            { icon: Search, t: 'Pick an astrologer', d: 'Compare ratings, languages, experience and per-minute price.' },
            { icon: MessageCircle, t: 'Chat, call or video', d: 'Start now if they are online, or schedule a time that suits you.' },
          ].map((s, i) => (
            <li key={s.t} className="rounded-[var(--radius-card)] border border-line bg-surface p-6">
              <div className="flex items-center justify-between">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-500 text-ink-900"><s.icon size={22} aria-hidden /></span>
                <span className="font-display text-4xl font-bold text-line">0{i + 1}</span>
              </div>
              <p className="mt-5 font-display text-lg font-semibold text-ink-900">{s.t}</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{s.d}</p>
            </li>
          ))}
        </ol>
      </Section>

      {/* Services */}
      {services && services.length > 0 && (
        <Section id="services" eyebrow="Services" title="Reports and consultations" more={{ href: '/services', label: 'All services' }}>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {services.slice(0, 4).map((s) => (
              <div key={s._id} className="flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5">
                <span className="w-fit rounded-full bg-primary-100 px-2.5 py-1 text-xs font-semibold text-ink-900">{humanize(s.category)}</span>
                <p className="mt-4 font-display text-base font-semibold text-ink-900">{s.name}</p>
                <p className="mt-1 line-clamp-3 flex-1 text-sm text-ink-600">{s.description}</p>
                <p className="mt-4 font-ui text-lg font-semibold text-ink-900 tabular">{formatMoney(s.priceMinor)}</p>
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* FAQs */}
      {faqs && faqs.length > 0 && (
        <Section id="faq" eyebrow="Questions" title="Frequently asked" more={{ href: '/help', label: 'Help centre' }}>
          <div className="divide-y divide-line rounded-[var(--radius-card)] border border-line bg-surface">
            {faqs.slice(0, 6).map((f) => (
              <details key={f._id} className="group px-6 py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-ink-900">
                  {f.question}
                  <ArrowRight size={18} className="shrink-0 transition-transform group-open:rotate-90" aria-hidden />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">{f.answer}</p>
              </details>
            ))}
          </div>
        </Section>
      )}
    </main>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-6xl space-y-6 px-5 py-16"><Skeleton className="h-96" /><Skeleton className="h-64" /></div>}>
      <HomeContent />
    </Suspense>
  );
}
