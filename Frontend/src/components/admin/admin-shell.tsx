'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, ExternalLink, LogOut, Menu } from 'lucide-react';
import { hasAdminAccess, type CurrentUser } from '@/lib/auth';
import { RequireUser, useSession } from '@/components/session/session-provider';
import { useApi } from '@/lib/api/use-api';
import { Avatar } from '@/components/ui';
import { Sidebar } from './sidebar';
import { can } from '@/lib/permissions';

/** Sections of modules the role can't read are missing. */
interface Counts { astrologers?: { kycPending: number; online: number }; refunds?: { pendingCount: number }; support?: { openTickets: number } }

export function AdminShell({ children }: { children: React.ReactNode }) {
  return <RequireUser allow={hasAdminAccess} fallback={<AdminShellSkeleton />}>{(user) => <Shell user={user}>{children}</Shell>}</RequireUser>;
}

function Shell({ user, children }: { user: CurrentUser; children: React.ReactNode }) {
  const { signOut } = useSession();
  const stats = useApi<Counts>(can(user, 'DASHBOARD', 'READ') ? '/admin/dashboard' : null).data;
  const alerts = (stats?.astrologers?.kycPending ?? 0) + (stats?.refunds?.pendingCount ?? 0) + (stats?.support?.openTickets ?? 0);

  // Below the lg width the menu is a drawer, opened from the header.
  const [menu, setMenu] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => { setMenu(false); requestAnimationFrame(() => menuButton.current?.focus()); }, []);
  useEffect(() => {
    if (!menu) return;
    const wide = window.matchMedia('(min-width: 64rem)');
    const onWide = () => { if (wide.matches) setMenu(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeMenu(); };
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    wide.addEventListener('change', onWide);
    window.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = overflow; wide.removeEventListener('change', onWide); window.removeEventListener('keydown', onKey); };
  }, [menu, closeMenu]);

  return (
    <div className="flex min-h-screen bg-fundo font-ui">
      <Sidebar user={user} drawer={menu} onClose={closeMenu} />
      {menu && <div aria-hidden onClick={closeMenu} className="fixed inset-0 z-30 bg-ink-900/40 lg:hidden" />}
      <div className="flex min-w-0 flex-1 flex-col" inert={menu}>
        <header className="sticky top-0 z-10 flex h-16 items-center justify-end gap-2 border-b border-line bg-primary-50/90 px-4 backdrop-blur sm:gap-5 sm:px-6 lg:px-8">
          <button ref={menuButton} type="button" onClick={() => setMenu(true)} aria-expanded={menu} aria-label="Open menu" className="mr-auto -ml-2 rounded-full p-2.5 text-ink-900 hover:bg-primary-100 lg:hidden">
            <Menu size={22} aria-hidden />
          </button>
          {stats?.astrologers && (
            <div className="hidden items-center gap-2 text-sm text-ink-600 sm:flex lg:mr-auto">
              <span className="h-2 w-2 rounded-full bg-success" aria-hidden />
              <span><b className="text-ink-900 tabular">{stats.astrologers.online}</b> astrologers online</span>
            </div>
          )}
          <Link href="/" target="_blank" className="hidden items-center gap-1.5 text-sm text-ink-600 hover:text-ink-900 md:flex">
            View site <ExternalLink size={14} />
          </Link>
          <Link href="/admin#alerts" className="relative rounded-full p-2 text-ink-800 hover:bg-primary-100" aria-label={`${alerts} items need attention`}>
            <Bell size={20} />
            {alerts > 0 && <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[11px] font-bold text-white">{alerts}</span>}
          </Link>
          <div className="flex items-center gap-2 border-l border-line pl-3 sm:gap-3 sm:pl-5">
            <Avatar name={user.name} photo={user.photoUrl} size={36} />
            <div className="hidden leading-tight sm:block">
              <p className="text-sm font-semibold text-ink-900">{user.name}</p>
              <p className="text-xs text-ink-600 capitalize">{user.userType.replace('_', ' ')}</p>
            </div>
            <button type="button" onClick={signOut} className="rounded-full p-2 text-ink-600 hover:bg-primary-100 hover:text-ink-900" aria-label="Log out" title="Log out">
              <LogOut size={18} />
            </button>
          </div>
        </header>
        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

export function AdminShellSkeleton() {
  return (
    <div className="flex min-h-screen bg-fundo">
      <div className="hidden w-72 border-r lg:block border-line bg-surface" />
      <div className="flex-1">
        <div className="h-16 border-b border-line bg-primary-50" />
      </div>
    </div>
  );
}
