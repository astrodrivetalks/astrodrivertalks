import Link from 'next/link';
import { AccountArea } from './account-area';
import { Logo } from './logo';
import { MobileMenu } from './mobile-menu';

const NAV = [
  { href: '/astrologers', label: 'Astrologers' },
  { href: '/horoscope', label: 'Horoscope' },
  { href: '/services', label: 'Services' },
  { href: '/help', label: 'Help' },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-fundo/85 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-3 px-4 sm:px-5 md:gap-6">
        <Logo />
        <nav aria-label="Main" className="hidden flex-1 items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full px-3.5 py-2 text-sm font-medium text-ink-800 hover:bg-ink-900/5 hover:text-ink-900">{n.label}</Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <AccountArea />
          <MobileMenu items={NAV} />
        </div>
      </div>
    </header>
  );
}
