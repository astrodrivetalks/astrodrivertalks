import type { ReactNode } from 'react';

export const inputCls =
  'mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none aria-[invalid=true]:border-danger';

export function Field({ id, label, error, hint, children, className = '' }: { id: string; label: string; error?: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="block text-sm font-medium text-ink-900">{label}</label>
      {children}
      {error ? <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-danger">{error}</p> : hint ? <p className="mt-1.5 text-xs text-ink-600">{hint}</p> : null}
    </div>
  );
}

export function FormMessage({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <p role="alert" className="rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>;
  if (ok) return <p role="status" className="rounded-xl border border-success/20 bg-success-soft px-3.5 py-2.5 text-sm text-success">{ok}</p>;
  return null;
}
