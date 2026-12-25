'use client';

import { Fragment } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Banknote, CalendarClock, LayoutGrid, LifeBuoy, Orbit, Sparkles, Star, Wallet, type LucideIcon } from 'lucide-react';
import { cx } from '@/components/ui';
import { useSession } from '@/components/session/session-provider';
import { can } from '@/lib/permissions';

interface Item { href: string; label: string; icon: LucideIcon; module?: string }

const ITEMS: Item[] = [
  { href: '/account', label: 'Overview', icon: LayoutGrid },
  { href: '/account/wallet', label: 'Wallet', icon: Wallet, module: 'APP_WALLET' },
  { href: '/account/consultations', label: 'Consultations', icon: CalendarClock, module: 'APP_CONSULTATIONS' },
  { href: '/account/profiles', label: 'Birth profiles', icon: Orbit, module: 'APP_BIRTH_PROFILES' },
  { href: '/account/support', label: 'Support', icon: LifeBuoy, module: 'APP_SUPPORT' },
];

/** Astrologers get their work first; what they use as a customer comes after it. */
const WORK: Item[] = [
  { href: '/account', label: 'Overview', icon: LayoutGrid },
  { href: '/account/consultations', label: 'Consultations', icon: CalendarClock, module: 'APP_CONSULTATIONS' },
  { href: '/account/earnings', label: 'Earnings', icon: Banknote, module: 'APP_ASTRO_EARNINGS' },
  { href: '/account/reviews', label: 'My reviews', icon: Star, module: 'APP_ASTRO_REVIEWS' },
  { href: '/account/my-profile', label: 'My profile', icon: Sparkles, module: 'APP_ASTRO_PROFILE' },
];
const PERSONAL = ITEMS.filter((i) => !WORK.some((w) => w.href === i.href));

export function AccountNav() {
  const path = usePathname();
  const { user } = useSession();
  const allowed = (items: Item[]) => items.filter((i) => !i.module || can(user, i.module, 'SHOW'));
  const groups = user?.userType === 'astrologer' ? [{ title: undefined, items: allowed(WORK) }, { title: 'Personal', items: allowed(PERSONAL) }] : [{ title: undefined, items: allowed(ITEMS) }];
  return (
    <nav aria-label="Account" className="flex gap-1 overflow-x-auto lg:flex-col">
      {groups.filter((g) => g.items.length).map((g) => (
        <Fragment key={g.title ?? ''}>
          {g.title && <p className="hidden px-4 pt-4 pb-1 text-xs font-semibold tracking-wide text-ink-600 uppercase lg:block">{g.title}</p>}
          {g.items.map(({ href, label, icon: I }) => {
            const active = href === '/account' ? path === href : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={active ? 'page' : undefined}
                className={cx('flex shrink-0 items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium', active ? 'bg-primary-500 font-semibold text-ink-900' : 'text-ink-800 hover:bg-ink-900/5')}>
                <I size={18} aria-hidden /> {label}
              </Link>
            );
          })}
        </Fragment>
      ))}
    </nav>
  );
}
