'use client';

import Link from 'next/link';
import { Wallet } from 'lucide-react';
import { useSession } from '@/components/session/session-provider';
import { useApi } from '@/lib/api/use-api';
import { can } from '@/lib/permissions';
import { homeFor } from '@/lib/auth';
import { formatMoney, humanize } from '@/lib/format';
import { Avatar, ButtonLink } from '@/components/ui';

/** Header sign-in buttons, or the signed-in user's avatar and wallet balance (loaded in the browser). */
export function AccountArea() {
  const { status, user } = useSession();
  const wallet = useApi<{ totalMinor: number }>(user?.userType === 'customer' && can(user, 'APP_WALLET', 'READ') ? '/me/wallet' : null);

  if (status === 'loading') return <div className="h-9 w-28 animate-pulse rounded-full bg-line/60" />;
  if (!user) {
    return (
      <>
        <span className="hidden sm:block"><ButtonLink href="/login" variant="ghost" size="sm" className="whitespace-nowrap">Sign in</ButtonLink></span>
        <ButtonLink href="/register" size="sm" className="whitespace-nowrap">Get started</ButtonLink>
      </>
    );
  }
  return (
    <>
      {wallet.data && (
        <Link href="/account/wallet" className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-ui text-sm font-semibold text-ink-900 hover:bg-fundo sm:flex">
          <Wallet size={16} aria-hidden /> <span className="tabular">{formatMoney(wallet.data.totalMinor)}</span>
        </Link>
      )}
      <Link href={homeFor(user)} className="flex items-center gap-2 rounded-full p-0.5 pr-3 hover:bg-ink-900/5" aria-label="Your account">
        <Avatar name={user.name} photo={user.photoUrl} size={34} />
        <span className="hidden leading-tight md:block">
          <span className="block text-sm font-semibold text-ink-900">{user.name.split(' ')[0]}</span>
          <span className="block text-xs whitespace-nowrap text-ink-600">{humanize(user.userType)}</span>
        </span>
      </Link>
    </>
  );
}
