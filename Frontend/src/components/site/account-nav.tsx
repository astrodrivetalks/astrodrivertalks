'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarClock, LayoutGrid, LifeBuoy, Orbit, Wallet } from 'lucide-react';
import { cx } from '@/components/ui';

const ITEMS = [
  { href: '/account', label: 'Overview', icon: LayoutGrid },
  { href: '/account/wallet', label: 'Wallet', icon: Wallet },
  { href: '/account/consultations', label: 'Consultations', icon: CalendarClock },
  { href: '/account/profiles', label: 'Birth profiles', icon: Orbit },
  { href: '/account/support', label: 'Support', icon: LifeBuoy },
];

export function AccountNav() {
  const path = usePathname();
  return (
    <nav aria-label="Account" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map(({ href, label, icon: I }) => {
        const active = href === '/account' ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}
            className={cx('flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium', active ? 'bg-primary-500 font-semibold text-ink-900' : 'text-ink-800 hover:bg-ink-900/5')}>
            <I size={18} aria-hidden /> {label}
          </Link>
        );
      })}
    </nav>
  );
}
