'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { Menu } from 'lucide-react';
import { useSession } from '@/components/session/session-provider';

const item = 'block rounded-xl px-3 py-2.5 text-sm font-medium text-ink-900 hover:bg-fundo';

/** The site menu on phones. It closes when a page is chosen, and has Sign in, which the header has no room for. */
export function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const { status } = useSession();
  const menu = useRef<HTMLDetailsElement>(null);
  const close = () => { if (menu.current) menu.current.open = false; };
  return (
    <details ref={menu} className="relative md:hidden">
      <summary className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-full hover:bg-ink-900/5" aria-label="Menu"><Menu size={20} /></summary>
      <nav aria-label="Mobile" className="absolute right-0 mt-2 w-56 rounded-2xl border border-line bg-surface p-2 shadow-lg">
        {items.map((n) => <Link key={n.href} href={n.href} onClick={close} className={item}>{n.label}</Link>)}
        {status === 'unauthenticated' && <Link href="/login" onClick={close} className={`${item} mt-1 border-t border-line sm:hidden`}>Sign in</Link>}
      </nav>
    </details>
  );
}
