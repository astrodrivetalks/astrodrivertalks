import { Suspense } from 'react';
import { LogOut } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { logout } from '@/app/actions/auth';
import { AccountNav } from '@/components/site/account-nav';
import { Avatar, Skeleton } from '@/components/ui';

async function Gate({ children }: { children: React.ReactNode }) {
  const user = await requireUser(undefined, '/account');
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="mb-4 hidden items-center gap-3 rounded-[var(--radius-card)] border border-line bg-surface p-4 lg:flex">
          <Avatar name={user.name} size={44} />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink-900">{user.name}</p>
            <p className="truncate text-xs text-ink-600">{user.userCode}</p>
          </div>
        </div>
        <AccountNav />
        <form action={logout} className="mt-2 hidden lg:block">
          <button className="flex w-full items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium text-ink-600 hover:bg-ink-900/5 hover:text-ink-900"><LogOut size={18} aria-hidden /> Sign out</button>
        </form>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export default function AccountLayout({ children }: LayoutProps<'/account'>) {
  return (
    <main>
      <Suspense fallback={<div className="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[240px_1fr]"><Skeleton className="h-72" /><Skeleton className="h-96" /></div>}>
        <Gate>{children}</Gate>
      </Suspense>
    </main>
  );
}
