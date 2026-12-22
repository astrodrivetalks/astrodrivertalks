import Link from 'next/link';
import { Suspense } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { Menu, Wallet } from 'lucide-react';
import { getCurrentUser, homeFor } from '@/lib/auth';
import { getAccessToken } from '@/lib/session';
import { api } from '@/lib/api/client';
import { formatMoney } from '@/lib/format';
import { Avatar, ButtonLink } from '@/components/ui';
import { Logo } from './logo';

const NAV = [
  { href: '/astrologers', label: 'Astrologers' },
  { href: '/horoscope', label: 'Horoscope' },
  { href: '/services', label: 'Services' },
  { href: '/help', label: 'Help' },
];

async function AccountArea() {
  // The header is on every page: if the API is down, show signed-out buttons instead of failing the page.
  let user: Awaited<ReturnType<typeof getCurrentUser>> = null;
  try {
    user = await getCurrentUser();
  } catch (err) {
    unstable_rethrow(err);
  }
  if (!user) {
    return (
      <>
        <ButtonLink href="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">Sign in</ButtonLink>
        <ButtonLink href="/register" size="sm">Get started</ButtonLink>
      </>
    );
  }
  let total: number | null = null;
  if (user.userType === 'customer') {
    const token = await getAccessToken();
    total = await api<{ totalMinor: number }>('/me/wallet', { token, cache: 'no-store' }).then((w) => w.totalMinor).catch(() => null);
  }
  return (
    <>
      {total !== null && (
        <Link href="/account/wallet" className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-ui text-sm font-semibold text-ink-900 hover:bg-fundo sm:flex">
          <Wallet size={16} aria-hidden /> <span className="tabular">{formatMoney(total)}</span>
        </Link>
      )}
      <Link href={homeFor(user.userType)} className="flex items-center gap-2 rounded-full p-0.5 pr-3 hover:bg-ink-900/5" aria-label="Your account">
        <Avatar name={user.name} size={34} />
        <span className="hidden text-sm font-semibold text-ink-900 md:inline">{user.name.split(' ')[0]}</span>
      </Link>
    </>
  );
}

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
          <Suspense fallback={<div className="h-9 w-28 animate-pulse rounded-full bg-line/60" />}>
            <AccountArea />
          </Suspense>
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
