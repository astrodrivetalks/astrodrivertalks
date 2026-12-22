import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';

export function Section({ id, eyebrow, title, more, children, className = '' }: { id?: string; eyebrow?: string; title: string; more?: { href: string; label: string }; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id ? `${id}-h` : undefined} className={`mx-auto w-full max-w-6xl px-5 pt-20 ${className}`}>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          {eyebrow && <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-ink-600 uppercase">{eyebrow}</p>}
          <h2 id={id ? `${id}-h` : undefined} className="font-display text-3xl font-bold tracking-tight text-ink-900">{title}</h2>
        </div>
        {more && (
          <Link href={more.href} className="flex items-center gap-1.5 text-sm font-semibold text-ink-900 underline-offset-4 hover:underline">
            {more.label} <ArrowRight size={16} aria-hidden />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}

export function PageHero({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="border-b border-line bg-primary-50">
      <div className="mx-auto w-full max-w-6xl px-5 py-12">
        {eyebrow && <p className="mb-2 text-xs font-semibold tracking-[0.14em] text-ink-600 uppercase">{eyebrow}</p>}
        <h1 className="font-display text-4xl font-bold tracking-tight text-ink-900">{title}</h1>
        {children && <div className="mt-3 max-w-2xl text-ink-600">{children}</div>}
      </div>
    </div>
  );
}
