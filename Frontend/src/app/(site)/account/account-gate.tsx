'use client';

import type { ReactNode } from 'react';
import { LogOut } from 'lucide-react';
import { RequireUser, useSession } from '@/components/session/session-provider';
import { AccountNav } from '@/components/site/account-nav';
import { Avatar, Skeleton } from '@/components/ui';

const Fallback = () => (
  <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[240px_1fr]"><Skeleton className="h-72" /><Skeleton className="h-96" /></div>
);

export function AccountGate({ children }: { children: ReactNode }) {
  const { signOut } = useSession();
  return (
    <RequireUser fallback={<Fallback />}>
      {(user) => (
        <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <div className="mb-4 hidden items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:flex">
              <Avatar name={user.name} photo={user.photoUrl} size={44} />
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink-900">{user.name}</p>
                <p className="truncate text-xs text-ink-600">{user.userCode}</p>
              </div>
            </div>
            <AccountNav />
            <button type="button" onClick={signOut} className="mt-2 hidden w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-ink-900/5 hover:text-ink-900 lg:flex">
              <LogOut size={18} aria-hidden /> Sign out
            </button>
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      )}
    </RequireUser>
  );
}
