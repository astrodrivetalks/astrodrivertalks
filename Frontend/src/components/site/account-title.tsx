import type { ReactNode } from 'react';

export function AccountTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink-900">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink-600">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
