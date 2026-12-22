import Link from 'next/link';
import { Menu } from 'lucide-react';
import { AccountArea } from './account-area';
import { Logo } from './logo';

const NAV = [
  { href: '/astrologers', label: 'Astrologers' },
  { href: '/horoscope', label: 'Horoscope' },
  { href: '/services', label: 'Services' },
  { href: '/help', label: 'Help' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-fundo/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-6 px-5">
        <Logo />
        <nav aria-label="Main" className="hidden flex-1 items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-800 hover:bg-ink-900/5 hover:text-ink-900">{n.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <AccountArea />
          <details className="relative md:hidden">
            <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full hover:bg-ink-900/5" aria-label="Menu"><Menu size={20} /></summary>
            <nav aria-label="Mobile" className="absolute right-0 mt-2 w-56 rounded-2xl border border-line bg-surface p-2 shadow-lg">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} className="block rounded-xl px-3 py-2.5 text-sm font-medium text-ink-900 hover:bg-fundo">{n.label}</Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
