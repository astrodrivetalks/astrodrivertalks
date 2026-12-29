'use client';

import Image from 'next/image';
import Link from 'next/link';
import logo from '@/assets/logo.png';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ChevronDown, LayoutDashboard, PanelLeftClose, PanelLeftOpen, Plus, X } from 'lucide-react';
import { GROUP_ORDER, RESOURCES, type ResourceConfig, newHref } from '@/lib/admin/resources';
import { ICONS } from './icons';
import { can, moduleKey, seesUserType } from '@/lib/permissions';
import type { CurrentUser } from '@/lib/auth';

const QUICK_CREATE = ['astrologers', 'promo-codes', 'horoscopes', 'banners', 'refunds', 'staff'];

/** Menus follow the role's Show permission; the Platform group is Super Admin-only. */
export function Sidebar({ user, drawer, onClose }: { user: CurrentUser; /** Below the lg width: whether the menu is open. */ drawer: boolean; onClose: () => void }) {
  const isSuperAdmin = user.userType === 'super_admin';
  const shows = (r: ResourceConfig) => can(user, moduleKey(r.api), 'SHOW') && (!r.fixedQuery?.userType || seesUserType(user, r.fixedQuery.userType));
  const quickCreate = QUICK_CREATE.filter((slug) => can(user, moduleKey(RESOURCES.find((x) => x.slug === slug)!.api), 'WRITE'));
  const pathname = usePathname();
  const [narrow, setCollapsed] = useState(false);
  const collapsed = narrow && !drawer; // the drawer always shows the full menu
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!drawer) return;
    const t = setTimeout(() => closeButton.current?.focus(), 50); // it can't take focus until the drawer has become visible
    return () => clearTimeout(t);
  }, [drawer]);
  const [menuOpen, setMenuOpen] = useState(false);
  const isActive = (r: ResourceConfig) => pathname === `/admin/${r.slug}` || pathname.startsWith(`/admin/${r.slug}/`);
  const activeGroup = RESOURCES.find(isActive)?.group;
  const [open, setOpen] = useState<Record<string, boolean>>(() => ({ Operations: true, ...(activeGroup ? { [activeGroup]: true } : {}) }));
  // Going to a page opens its group, e.g. Access after New customer on the Customers page. It can still be closed by hand.
  const [shownPath, setShownPath] = useState(pathname);
  if (shownPath !== pathname) {
    setShownPath(pathname);
    if (activeGroup) setOpen((o) => ({ ...o, [activeGroup]: true }));
  }

  const groups = GROUP_ORDER.map((g) => ({ name: g, items: RESOURCES.filter((r) => r.group === g && (r.superAdminOnly ? isSuperAdmin : shows(r))) })).filter((g) => g.items.length);
  const linkBase = 'flex items-center gap-3 rounded-full px-4 py-2.5 font-ui text-sm transition-colors';

  return (
    <aside onClick={(e) => { if (drawer && (e.target as HTMLElement).closest('a')) onClose(); }}
      className={`fixed inset-y-0 left-0 z-40 flex h-dvh w-72 max-w-[85vw] shrink-0 flex-col border-r border-line bg-surface transition-[width,translate,visibility] lg:visible lg:sticky lg:top-0 lg:z-auto lg:max-w-none lg:translate-x-0 ${drawer ? 'shadow-2xl' : 'invisible -translate-x-full'} ${collapsed ? 'lg:w-20' : ''}`}>
      <div className="flex h-16 items-center justify-between px-5">
        {collapsed ? (
          <Link href="/admin" aria-label="Astro Drive Talks admin" className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-500 font-display text-sm font-extrabold text-ink-900">AD</Link>
        ) : (
          <Link href="/admin" className="inline-flex shrink-0">
            <Image src={logo} alt="Astro Drive Talks admin" loading="eager" style={{ height: 36, width: 'auto' }} sizes="100px" />
          </Link>
        )}
        <button ref={closeButton} type="button" onClick={onClose} className="-mr-2 rounded-full p-2.5 text-ink-800 hover:bg-fundo lg:hidden" aria-label="Close menu"><X size={20} aria-hidden /></button>
        <button onClick={() => setCollapsed(!collapsed)} className="hidden rounded-lg p-1.5 lg:block text-ink-600 hover:bg-fundo" aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
          {collapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>

      {quickCreate.length > 0 && <div className="relative px-4 pb-3">
        <button
          onClick={() => setMenuOpen(!menuOpen)}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ink-900 font-ui text-sm font-semibold text-white hover:bg-ink-800"
          aria-expanded={menuOpen}
        >
          <Plus size={18} /> {!collapsed && <>Create <ChevronDown size={16} className="ml-auto" /></>}
        </button>
        {menuOpen && (
          <div className="absolute inset-x-4 top-12 z-20 rounded-2xl border border-line bg-surface p-1.5 shadow-lg" onMouseLeave={() => setMenuOpen(false)}>
            {quickCreate.map((slug) => {
              const r = RESOURCES.find((x) => x.slug === slug)!;
              const Icon = ICONS[r.icon];
              return (
                <Link key={slug} href={newHref(slug)} onClick={() => setMenuOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 font-ui text-sm text-ink-800 hover:bg-primary-50">
                  {Icon && <Icon size={16} />} New {r.singular.toLowerCase()}
                </Link>
              );
            })}
          </div>
        )}
      </div>}

      <nav className="flex-1 space-y-1 overflow-y-auto px-4 pb-6" aria-label="Admin">
        {can(user, 'DASHBOARD', 'SHOW') && (
          <Link href="/admin" className={`${linkBase} ${pathname === '/admin' ? 'bg-primary-500 font-semibold text-ink-900' : 'text-ink-800 hover:bg-fundo'}`}>
            <LayoutDashboard size={18} /> {!collapsed && 'Dashboard'}
          </Link>
        )}
        {groups.map((g) => (
          <div key={g.name} className="pt-1">
            {!collapsed && (
              <button
                onClick={() => setOpen((o) => ({ ...o, [g.name]: !o[g.name] }))}
                className="flex w-full items-center justify-between rounded-full px-4 py-2 font-ui text-sm font-semibold text-ink-900 hover:bg-fundo"
                aria-expanded={!!open[g.name]}
              >
                {g.name} <ChevronDown size={16} className={`text-ink-600 transition-transform ${open[g.name] ? 'rotate-180' : ''}`} />
              </button>
            )}
            {(collapsed || open[g.name]) && (
              <ul className={collapsed ? 'space-y-1' : 'ml-5 space-y-0.5 border-l border-line pl-2'}>
                {g.items.map((r) => {
                  const active = isActive(r);
                  const Icon = ICONS[r.icon];
                  return (
                    <li key={r.slug}>
                      <Link
                        href={`/admin/${r.slug}`}
                        title={collapsed ? r.label : undefined}
                        className={`flex items-center gap-3 rounded-full px-3 py-2 font-ui text-sm transition-colors ${active ? 'bg-primary-500 font-semibold text-ink-900' : 'text-ink-800 hover:bg-fundo'}`}
                      >
                        {Icon && <Icon size={16} className={active ? 'text-ink-900' : 'text-ink-600'} />}
                        {!collapsed && r.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
      </nav>
    </aside>
  );
}
