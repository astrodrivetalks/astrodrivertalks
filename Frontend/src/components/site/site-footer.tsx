import Link from 'next/link';
import { Logo } from './logo';

const COLS = [
  { title: 'Consult', links: [['/astrologers', 'All astrologers'], ['/astrologers?online=true', 'Online now'], ['/services', 'Services & reports']] },
  { title: 'Horoscope', links: [['/horoscope', "Today's rasi palan"], ['/horoscope/MESHA', 'Mesha'], ['/horoscope/SIMHA', 'Simha']] },
  { title: 'Company', links: [['/help', 'Help & FAQs'], ['/p/terms', 'Terms'], ['/p/privacy', 'Privacy'], ['/p/refund-policy', 'Refund policy']] },
];

export function SiteFooter() {
  return (
    <footer className="mt-24 bg-ink-900 text-white/80">
      <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">
            Horoscopes, birth charts and private consultations with verified astrologers, in Tamil and English.
          </p>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <p className="font-display text-sm font-semibold text-white">{c.title}</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {c.links.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-primary-400">{label}</Link></li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto w-full max-w-6xl px-5 py-5 text-xs text-white/50">
          Astrology guidance is for personal insight and is not a substitute for medical, legal or financial advice.
        </p>
      </div>
    </footer>
  );
}
