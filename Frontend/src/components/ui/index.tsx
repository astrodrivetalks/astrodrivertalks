import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { humanize } from '@/lib/format';
import { Photo } from './photo';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

type Variant = 'primary' | 'dark' | 'outline' | 'ghost' | 'danger';
const variants: Record<Variant, string> = {
  primary: 'bg-primary-500 text-ink-900 hover:bg-primary-400 focus-visible:ring-primary-700',
  dark: 'bg-ink-900 text-white hover:bg-ink-800 focus-visible:ring-ink-600',
  outline: 'border border-line bg-surface text-ink-900 hover:bg-fundo focus-visible:ring-ink-600',
  ghost: 'text-ink-800 hover:bg-ink-900/5 focus-visible:ring-ink-600',
  danger: 'border border-danger/30 bg-surface text-danger hover:bg-danger-soft focus-visible:ring-danger',
};
const sizes = { sm: 'h-9 px-3 text-sm', md: 'h-11 px-5 text-sm', lg: 'h-12 px-6 text-base' };
const btn = (v: Variant, s: keyof typeof sizes, extra?: string) =>
  cx('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50', variants[v], sizes[s], extra);

export function Button({ variant = 'primary', size = 'md', className, ...p }: ComponentProps<'button'> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <button className={btn(variant, size, className)} {...p} />;
}
export function ButtonLink({ variant = 'primary', size = 'md', className, ...p }: ComponentProps<typeof Link> & { variant?: Variant; size?: keyof typeof sizes }) {
  return <Link className={btn(variant, size, className)} {...p} />;
}

export function Card({ className, ...p }: ComponentProps<'div'>) {
  return <div className={cx('rounded-[var(--radius-card)] border border-line bg-surface', className)} {...p} />;
}

const TONES = {
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-[#8a5300]',
  danger: 'bg-danger-soft text-danger',
  neutral: 'bg-fundo text-ink-800 border border-line',
  primary: 'bg-primary-100 text-ink-900',
  dark: 'bg-ink-900 text-white',
};
export type Tone = keyof typeof TONES;

const STATUS_TONE: Record<string, Tone> = {
  active: 'success', approved: 'success', verified: 'success', published: 'success', successful: 'success', completed: 'success', paid: 'success', live: 'success', healthy: 'success', resolved: 'success', true: 'success',
  pending: 'warning', requested: 'warning', submitted: 'warning', under_review: 'warning', in_review: 'warning', processing: 'warning', in_progress: 'warning', scheduled: 'warning', configuring: 'warning', pending_review: 'warning', pending_approval: 'warning', open: 'warning', refund_pending: 'warning', degraded: 'warning', pending_customer: 'warning', on_hold: 'warning', confirmed: 'primary', trial: 'primary',
  rejected: 'danger', failed: 'danger', suspended: 'danger', cancelled: 'danger', missed: 'danger', disputed: 'danger', revoked: 'danger', down: 'danger', urgent: 'danger', expired: 'danger', frozen: 'danger', flagged: 'danger', high: 'warning',
};
export const toneFor = (v: unknown): Tone => STATUS_TONE[String(v)] ?? 'neutral';

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap', TONES[tone], className)}>{children}</span>;
}
export function StatusBadge({ value }: { value: unknown }) {
  if (value === undefined || value === null || value === '') return <span className="text-ink-400">—</span>;
  const label = typeof value === 'boolean' ? (value ? 'Yes' : 'No') : humanize(String(value));
  return <Badge tone={toneFor(value)}>{label}</Badge>;
}

/** The person's photo, or their initials. */
export function Avatar({ name, photo, size = 40, online }: { name?: string; photo?: string | null; size?: number; online?: boolean }) {
  const init = (name ?? '?').split(/\s+/).filter((p) => !/^(dr|shri|guru|pandit|acharya)\.?$/i.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span className="flex h-full w-full items-center justify-center rounded-full bg-primary-200 font-ui font-semibold text-ink-900" style={{ fontSize: size * 0.36 }}>
        {init}
      </span>
      {photo && <Photo src={photo} />}
      {online !== undefined && (
        <span className={cx('absolute right-0 bottom-0 rounded-full border-2 border-surface', online ? 'bg-success' : 'bg-ink-400')} style={{ width: size * 0.28, height: size * 0.28 }} aria-label={online ? 'Online' : 'Offline'} />
      )}
    </span>
  );
}

export function EmptyState({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-primary-100 text-xl">✦</div>
      <p className="font-ui text-base font-semibold text-ink-900">{title}</p>
      {description && <p className="max-w-sm text-sm text-ink-600">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function Alert({ tone = 'warning', children, action }: { tone?: 'warning' | 'danger' | 'success' | 'info'; children: ReactNode; action?: ReactNode }) {
  const t = { warning: 'bg-primary-100 border-primary-300', danger: 'bg-danger-soft border-danger/20', success: 'bg-success-soft border-success/20', info: 'bg-fundo border-line' }[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cx('flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm text-ink-900', t)}>
      <div className="flex-1">{children}</div>
      {action}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx('animate-pulse rounded-xl bg-line/60', className)} aria-hidden />;
}

export function Stars({ value }: { value?: number }) {
  const v = Math.round((value ?? 0) * 10) / 10;
  return (
    <span className="inline-flex items-center gap-1 font-ui text-sm font-semibold text-ink-900">
      <span className="text-warning" aria-hidden>★</span>
      {v > 0 ? v.toFixed(1) : 'New'}
    </span>
  );
}
