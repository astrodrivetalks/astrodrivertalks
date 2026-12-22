import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { authedApi } from '@/lib/api/authed';
import type { Paged } from '@/lib/api/client';
import type { LedgerEntry, WalletSummary } from '@/lib/account/types';
import { AccountTitle } from '@/components/site/account-title';
import { Badge, Card, EmptyState, Skeleton } from '@/components/ui';
import { formatDateTime, formatMoney, humanize } from '@/lib/format';
import { RechargeForm } from './recharge-form';

export const metadata: Metadata = { title: 'Wallet' };

async function Balance() {
  const w = await authedApi<WalletSummary>('/me/wallet', {}, '/account/wallet');
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="rounded-[var(--radius-card)] bg-ink-900 p-5 text-white">
        <p className="text-sm text-white/70">Available</p>
        <p className="mt-1 font-ui text-3xl font-semibold tabular">{formatMoney(w.totalMinor)}</p>
      </div>
      <Card className="p-5"><p className="text-sm text-ink-600">Cash</p><p className="mt-1 font-ui text-2xl font-semibold text-ink-900 tabular">{formatMoney(w.balanceMinor)}</p></Card>
      <Card className="p-5"><p className="text-sm text-ink-600">Bonus <span className="text-xs">(spent first)</span></p><p className="mt-1 font-ui text-2xl font-semibold text-success tabular">{formatMoney(w.bonusMinor)}</p></Card>
    </div>
  );
}

async function Ledger({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Math.max(1, Number((await searchParams).page ?? 1) || 1);
  const l = await authedApi<Paged<LedgerEntry>>(`/me/wallet/ledger?page=${page}&limit=15`, {}, '/account/wallet');
  const pages = Math.ceil(l.total / l.limit);
  if (!l.items.length) return <EmptyState title="No activity yet" description="Recharges, sessions and refunds will appear here." />;
  return (
    <>
      <ul className="divide-y divide-line">
        {l.items.map((e) => (
          <li key={e._id} className="flex items-center gap-4 px-6 py-4">
            <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${e.direction === 'credit' ? 'bg-success-soft text-success' : 'bg-fundo text-ink-800'}`}>
              {e.direction === 'credit' ? <ArrowDownLeft size={18} aria-hidden /> : <ArrowUpRight size={18} aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-ink-900">{e.description ?? humanize(e.category)}</p>
              <p className="text-xs text-ink-600">{formatDateTime(e.createdAt)} {e.balanceType === 'bonus' && <Badge tone="primary" className="ml-1">Bonus</Badge>}</p>
            </div>
            <div className="text-right">
              <p className={`font-ui font-semibold tabular ${e.direction === 'credit' ? 'text-success' : 'text-ink-900'}`}>{e.direction === 'credit' ? '+' : '−'}{formatMoney(e.amountMinor)}</p>
              <p className="text-xs text-ink-600 tabular">Bal. {formatMoney(e.balanceAfterMinor)}</p>
            </div>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between border-t border-line px-6 py-4 text-sm">
          {page > 1 ? <Link href={`?page=${page - 1}`} className="font-semibold hover:underline">← Newer</Link> : <span />}
          <span className="text-ink-600">Page {page} of {pages}</span>
          {page < pages ? <Link href={`?page=${page + 1}`} className="font-semibold hover:underline">Older →</Link> : <span />}
        </nav>
      )}
    </>
  );
}

export default function WalletPage({ searchParams }: PageProps<'/account/wallet'>) {
  return (
    <>
      <AccountTitle title="Wallet" sub="Pay for consultations per minute. Refunds come back here." />
      <Suspense fallback={<Skeleton className="h-28" />}><Balance /></Suspense>
      <div className="mt-6 grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="p-6 xl:self-start">
          <h2 className="mb-4 font-display text-lg font-semibold text-ink-900">Add money</h2>
          <RechargeForm />
        </Card>
        <Card className="overflow-hidden">
          <h2 className="border-b border-line px-6 py-4 font-display text-lg font-semibold text-ink-900">Activity</h2>
          <Suspense fallback={<div className="space-y-3 p-6"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>}>
            <Ledger searchParams={searchParams as Promise<{ page?: string }>} />
          </Suspense>
        </Card>
      </div>
    </>
  );
}
