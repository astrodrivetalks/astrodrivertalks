'use client';

import { useSearchParams } from 'next/navigation';
import type { ReactNode } from 'react';
import { QueryView } from '@/components/session/query-view';
import { Pager } from '@/components/site/pager';
import { Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import type { Earnings, Payout } from '@/lib/account/types';
import type { Paged } from '@/lib/api/errors';
import { useApi } from '@/lib/api/use-api';
import { formatDate, formatMoney } from '@/lib/format';

const monthName = (m: string) => new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));
const TH = ({ children, right }: { children: ReactNode; right?: boolean }) => <th scope="col" className={`px-3 py-3 first:pl-6 last:pr-6 text-xs font-semibold tracking-wide whitespace-nowrap text-ink-600 uppercase ${right ? 'text-right' : 'text-left'}`}>{children}</th>;
const TD = ({ children, right, strong }: { children: ReactNode; right?: boolean; strong?: boolean }) => <td className={`px-3 py-3 first:pl-6 last:pr-6 whitespace-nowrap ${right ? 'text-right tabular' : ''} ${strong ? 'font-semibold text-ink-900' : 'text-ink-800'}`}>{children}</td>;

export function EarningsSummary() {
  const q = useApi<Earnings>('/me/astrologer/earnings');
  return <QueryView q={q} skeleton={<Skeleton className="h-96" />}>{(e) => <Summary e={e} />}</QueryView>;
}

function Summary({ e }: { e: Earnings }) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-[var(--radius-card)] bg-ink-900 p-5 text-white">
          <p className="text-sm text-white/70">Earned this month</p>
          <p className="mt-1 font-ui text-3xl font-semibold tabular">{formatMoney(e.thisMonth.netMinor)}</p>
          <p className="mt-1 text-sm text-white/70">{formatMoney(e.total.netMinor)} in total</p>
        </div>
        <Card className="p-5"><p className="text-sm text-ink-600">Paid out</p><p className="mt-1 font-ui text-2xl font-semibold text-success tabular">{formatMoney(e.paidMinor)}</p></Card>
        <Card className="p-5"><p className="text-sm text-ink-600">Payouts on the way</p><p className="mt-1 font-ui text-2xl font-semibold text-ink-900 tabular">{formatMoney(e.pendingMinor)}</p></Card>
      </div>
      <Card className="mt-6 overflow-hidden">
        <h2 className="border-b border-line px-6 py-4 font-display text-lg font-semibold text-ink-900">Last 6 months</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line bg-fundo/60"><TH>Month</TH><TH right>Sessions</TH><TH right>Customers paid</TH><TH right>Commission</TH><TH right>You earn</TH></tr></thead>
            <tbody>
              {e.months.map((m) => (
                <tr key={m.month} className="border-b border-line last:border-0">
                  <TD>{monthName(m.month)}</TD><TD right>{m.sessions}</TD><TD right>{formatMoney(m.grossMinor)}</TD><TD right>{formatMoney(m.commissionMinor)}</TD><TD right strong>{formatMoney(m.netMinor)}</TD>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="border-t border-line px-6 py-3 text-xs text-ink-600">Estimated with your current commission, before tax. The payouts below are the final amounts.</p>
      </Card>
    </>
  );
}

export function Payouts() {
  const page = Math.max(1, Number(useSearchParams().get('page') ?? 1) || 1);
  const q = useApi<Paged<Payout>>(`/me/astrologer/payouts?page=${page}&limit=10`);
  return (
    <QueryView q={q} skeleton={<div className="p-6"><Skeleton className="h-24" /></div>}>
      {(d) => (d.items.length ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-line bg-fundo/60"><TH>Payout</TH><TH>Period</TH><TH right>Earned</TH><TH right>Commission</TH><TH right>Tax</TH><TH right>Paid to you</TH><TH>Status</TH></tr></thead>
              <tbody>
                {d.items.map((p) => (
                  <tr key={p._id} className="border-b border-line last:border-0">
                    <TD><span className="font-mono text-xs">{p.code}</span>{p.reference && <span className="block text-xs text-ink-600">Ref. {p.reference}</span>}</TD>
                    <TD>{p.periodFrom ? `${formatDate(p.periodFrom)}${p.periodTo ? ` – ${formatDate(p.periodTo)}` : ''}` : formatDate(p.createdAt)}</TD>
                    <TD right>{formatMoney(p.grossMinor)}</TD><TD right>{formatMoney(p.commissionMinor ?? 0)}</TD><TD right>{formatMoney(p.taxWithheldMinor ?? 0)}</TD><TD right strong>{formatMoney(p.netMinor)}</TD>
                    <TD><StatusBadge value={p.status} /></TD>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pager page={page} pages={Math.ceil(d.total / d.limit)} />
        </>
      ) : <EmptyState title="No payouts yet" description="Payouts appear here once the finance team creates them." />)}
    </QueryView>
  );
}
