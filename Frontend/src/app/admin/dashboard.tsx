'use client';

import Link from 'next/link';
import { AlertTriangle, ArrowDownLeft, ArrowUpRight, ChevronRight, FileText, RefreshCw, Users } from 'lucide-react';
import { useSession } from '@/components/session/session-provider';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { CurrentUser } from '@/lib/auth';
import { Avatar, Card, Skeleton, StatusBadge, Stars } from '@/components/ui';
import { formatDateTime, formatMoney, humanize } from '@/lib/format';
import { can, moduleKey, seesUserType } from '@/lib/permissions';
import { GROUP_ORDER, RESOURCES } from '@/lib/admin/resources';
import { ICONS } from '@/components/admin/icons';

type Bucket = { count: number; amountMinor: number };
/** Each section is missing when the role can't read the module it comes from. */
interface DashboardData {
  customers?: { total: number; newThisMonth: number };
  astrologers?: { byStatus: Record<string, Bucket>; kycPending: number; online: number };
  consultations?: { byStatus: Record<string, Bucket> };
  revenue?: Record<string, Bucket>;
  refunds?: { pendingCount: number; pendingAmountMinor: number };
  support?: { openTickets: number };
  recentTransactions?: { _id: string; code: string; type: string; netMinor: number; status: string; createdAt: string; userId?: { name: string; photoUrl?: string } }[];
  topAstrologers?: { _id: string; displayName: string; photoUrl?: string; rating: number; consultationCount: number; isOnline: boolean; specializations: string[] }[];
  daily?: { date: string; consultations: number; amountMinor: number }[];
}

const b = (x?: Bucket) => x ?? { count: 0, amountMinor: 0 };

function MetricCard({ label, value, tone, sub, href, progress, barTone }: { label: string; value: string; tone: string; sub: string; href: string; progress: number; barTone: string }) {
  return (
    <Card className="flex flex-col p-5">
      <p className="text-sm font-medium text-ink-800">{label}</p>
      <p className={`mt-2 text-[28px] leading-tight font-semibold tabular ${tone}`}>{value}</p>
      <div className="mt-5 h-2 overflow-hidden rounded-full bg-fundo" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`${label} share`}>
        <div className={`h-full rounded-full ${barTone}`} style={{ width: `${Math.max(3, Math.min(100, progress * 100))}%` }} />
      </div>
      <Link href={href} className="mt-4 flex items-center justify-between text-sm text-ink-800 hover:text-ink-900">
        <span className="flex items-center gap-2"><FileText size={16} className="text-ink-600" /> {sub}</span>
        <ChevronRight size={16} />
      </Link>
    </Card>
  );
}

const SKELETON = <div className="space-y-6"><Skeleton className="h-16 w-80" /><Skeleton className="h-64" /><Skeleton className="h-72" /></div>;

export function Dashboard() {
  const { user } = useSession();
  const allowed = can(user, 'DASHBOARD', 'READ');
  const q = useApi<DashboardData>(allowed ? '/admin/dashboard' : null);
  if (!allowed) return <Welcome user={user} />;
  return <QueryView q={q} skeleton={SKELETON}>{(d) => <Content d={d} user={user} />}</QueryView>;
}

/** Home for a role without dashboard access: links to the menus it can open. */
function Welcome({ user }: { user: CurrentUser | null }) {
  const items = RESOURCES.filter((r) => !r.superAdminOnly && can(user, moduleKey(r.api), 'SHOW') && (!r.fixedQuery?.userType || seesUserType(user, r.fixedQuery.userType)))
    .sort((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-ui text-2xl font-semibold sm:text-3xl tracking-tight text-ink-900">Welcome, {user?.name.split(' ')[0]}</h1>
        <p className="mt-1 text-sm text-ink-600">Your role gives you access to these sections.</p>
      </div>
      {items.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-600">Your role doesn&apos;t include any admin sections yet. Ask an administrator to update it.</Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((r) => {
            const Icon = ICONS[r.icon];
            return (
              <Link key={r.slug} href={`/admin/${r.slug}`} className="group flex items-start gap-4 rounded-[var(--radius-card)] border border-line bg-surface p-5 hover:border-ink-900">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-ink-900">{Icon && <Icon size={18} aria-hidden />}</span>
                <span className="min-w-0">
                  <span className="block font-semibold text-ink-900">{r.label}</span>
                  <span className="block text-xs text-ink-600">{r.group} · {r.description}</span>
                </span>
                <ChevronRight size={16} className="ml-auto mt-1 shrink-0 text-ink-400 group-hover:text-ink-900" aria-hidden />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Content({ d, user }: { d: DashboardData; user: CurrentUser | null }) {
  const c = d.consultations?.byStatus ?? {};
  const kycPending = d.astrologers?.kycPending ?? 0;
  const refunds = d.refunds ?? { pendingCount: 0, pendingAmountMinor: 0 };
  const openTickets = d.support?.openTickets ?? 0;
  const totalCons = Object.values(c).reduce((s, x) => s + x.count, 0) || 1;
  const consRevenue = b(d.revenue?.consultation_payment);
  const recharge = b(d.revenue?.wallet_recharge);
  const maxDay = Math.max(1, ...(d.daily ?? []).map((x) => x.amountMinor));
  const approved = b(d.astrologers?.byStatus.approved).count;
  const pendingAstro = b(d.astrologers?.byStatus.pending).count;

  return (
    <>
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold sm:text-3xl tracking-tight text-ink-900">Hello, {user?.name.split(' ')[0]}</h1>
          <p className="mt-1 text-sm text-ink-600">Track consultations, payments and your astrologer network this month.</p>
        </div>
        <Link href="/admin" className="flex items-center gap-2 text-sm text-ink-800 hover:text-ink-900"><RefreshCw size={16} /> Updated just now</Link>
      </div>

      {(kycPending > 0 || refunds.pendingCount > 0 || openTickets > 0) && (
        <div id="alerts" className="mb-8 flex flex-wrap items-start gap-4 rounded-2xl bg-primary-100 px-5 py-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-300"><AlertTriangle size={18} className="text-ink-900" /></span>
          <div className="min-w-0 flex-1 text-sm text-ink-900">
            <p className="font-medium">
              {[
                kycPending && `${kycPending} astrologer KYC ${kycPending === 1 ? 'review' : 'reviews'}`,
                refunds.pendingCount && `${refunds.pendingCount} pending refunds (${formatMoney(refunds.pendingAmountMinor)})`,
                openTickets && `${openTickets} open support tickets`,
              ].filter(Boolean).join(' · ')}
            </p>
            <p className="text-ink-800">These need attention to keep customers and astrologers happy.</p>
          </div>
          <div className="flex w-full shrink-0 gap-4 text-sm font-semibold sm:w-auto">
            {kycPending > 0 && <Link href="/admin/astrologers?kycStatus=submitted" className="underline underline-offset-4">Review KYC</Link>}
            {refunds.pendingCount > 0 && <Link href="/admin/refunds?status=requested" className="underline underline-offset-4">Refunds</Link>}
            {openTickets > 0 && <Link href="/admin/tickets?status=open" className="underline underline-offset-4">Tickets</Link>}
          </div>
        </div>
      )}

      {(d.consultations || d.refunds) && <Card className="mb-6 p-4 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-ink-900">{d.consultations ? 'Consultations this month' : 'Refunds'}</h2>
          <span className="shrink-0 rounded-full border border-line px-3 py-1 text-sm text-ink-800">This month</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {d.consultations && <><MetricCard label="Completed" value={formatMoney(b(c.completed).amountMinor)} tone="text-success" sub={`${b(c.completed).count} consultations`} href="/admin/consultations?status=completed" progress={b(c.completed).count / totalCons} barTone="bg-success" />
          <MetricCard label="Confirmed & upcoming" value={formatMoney(b(c.confirmed).amountMinor + b(c.in_progress).amountMinor)} tone="text-ink-900" sub={`${b(c.confirmed).count + b(c.in_progress).count} consultations`} href="/admin/consultations?status=confirmed" progress={(b(c.confirmed).count + b(c.in_progress).count) / totalCons} barTone="bg-ink-900" /></>}
          {d.refunds && <MetricCard label="Pending refunds" value={formatMoney(refunds.pendingAmountMinor)} tone="text-warning" sub={`${refunds.pendingCount} refund requests`} href="/admin/refunds?status=requested" progress={refunds.pendingCount / Math.max(1, totalCons)} barTone="bg-warning" />}
          {d.consultations && <MetricCard label="Cancelled & missed" value={formatMoney(b(c.cancelled).amountMinor + b(c.missed).amountMinor)} tone="text-danger" sub={`${b(c.cancelled).count + b(c.missed).count} consultations`} href="/admin/consultations?status=cancelled" progress={(b(c.cancelled).count + b(c.missed).count) / totalCons} barTone="bg-danger" />}
        </div>
      </Card>}

      <div className="mb-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {d.daily && <Card className="p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-ink-900">Daily consultation value</h2>
          <p className="mb-6 text-sm text-ink-600">Booked consultation amount per day, last 14 days.</p>
          <div className="flex h-56 items-end gap-1 sm:gap-2" role="img" aria-label={`Daily consultation value for the last 14 days; highest ${formatMoney(maxDay)}`}>
            {d.daily.map((x) => (
              <div key={x.date} className="group flex h-full min-w-0 flex-1 flex-col items-center gap-2">
                <div className="relative flex w-full flex-1 items-end">
                  <div className="w-full rounded-t-lg bg-primary-500 transition-colors group-hover:bg-primary-600" style={{ height: `${Math.max(2, (x.amountMinor / maxDay) * 100)}%` }} />
                  <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 rounded-lg bg-ink-900 px-2 py-1 text-xs whitespace-nowrap text-white group-hover:block">
                    {formatMoney(x.amountMinor)} · {x.consultations}
                  </span>
                </div>
                <span className="text-[11px] text-ink-600 tabular">{x.date.slice(8)}</span>
              </div>
            ))}
          </div>
        </Card>}

        {(d.revenue || d.customers || d.astrologers) && <Card className="p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink-900">{d.revenue ? 'Money movement' : 'Customers and astrologers'}</h2>
            <span className="shrink-0 text-sm text-ink-600">This month</span>
          </div>
          <div className="space-y-3">
            {[
              ...(d.revenue ? [{ label: 'Wallet recharges', value: recharge.amountMinor, n: recharge.count, icon: ArrowDownLeft, tone: 'text-success' },
              { label: 'Consultation revenue', value: consRevenue.amountMinor, n: consRevenue.count, icon: ArrowUpRight, tone: 'text-ink-900' }] : []),
              ...(d.customers ? [{ label: 'Customers', value: null, n: d.customers.total, extra: `+${d.customers.newThisMonth} new`, icon: Users, tone: 'text-ink-900' }] : []),
            ].map((m) => (
              <div key={m.label} className="flex items-center gap-4 rounded-2xl border border-line p-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-fundo"><m.icon size={20} className="text-ink-800" /></span>
                <div className="flex-1">
                  <p className="text-sm text-ink-600">{m.label}</p>
                  <p className={`text-xl font-semibold tabular ${m.tone}`}>{m.value === null ? m.n.toLocaleString('en-IN') : formatMoney(m.value)}</p>
                </div>
                <span className="text-sm text-ink-600 tabular">{('extra' in m && m.extra) || `${m.n} txns`}</span>
              </div>
            ))}
            {d.astrologers && <div className="grid grid-cols-2 gap-3 pt-1 text-sm">
              <div className="rounded-2xl bg-success-soft p-4"><p className="text-ink-800">Approved astrologers</p><p className="text-xl font-semibold text-success tabular">{approved}</p></div>
              <div className="rounded-2xl bg-warning-soft p-4"><p className="text-ink-800">Awaiting approval</p><p className="text-xl font-semibold text-[#8a5300] tabular">{pendingAstro}</p></div>
            </div>}
          </div>
        </Card>}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {d.recentTransactions && <Card className="overflow-hidden">
          <div className="flex items-center justify-between p-6 pb-3">
            <h2 className="text-lg font-semibold text-ink-900">Recent transactions</h2>
            <Link href="/admin/transactions" className="text-sm font-semibold underline underline-offset-4">View all</Link>
          </div>
          <div className="overflow-x-auto">
          <table className="w-full text-sm whitespace-nowrap">
            <thead><tr className="border-y border-line bg-fundo/60 text-left text-xs tracking-wide text-ink-600 uppercase"><th className="px-6 py-2.5">Code</th><th className="px-3 py-2.5">Customer</th><th className="px-3 py-2.5">Type</th><th className="px-3 py-2.5 text-right">Amount</th><th className="px-6 py-2.5">Status</th></tr></thead>
            <tbody>
              {d.recentTransactions.map((t) => (
                <tr key={t._id} className="border-b border-line last:border-0">
                  <td className="px-6 py-3"><Link href={`/admin/transactions/${t._id}`} className="font-mono text-xs hover:underline">{t.code}</Link><p className="text-xs text-ink-600">{formatDateTime(t.createdAt)}</p></td>
                  <td className="px-3 py-3">{t.userId ? <span className="flex items-center gap-2.5"><Avatar name={t.userId.name} photo={t.userId.photoUrl} size={30} />{t.userId.name}</span> : '—'}</td>
                  <td className="px-3 py-3 text-ink-800">{humanize(t.type)}</td>
                  <td className="px-3 py-3 text-right font-semibold tabular">{formatMoney(t.netMinor)}</td>
                  <td className="px-6 py-3"><StatusBadge value={t.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Card>}

        {d.topAstrologers && <Card className="p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-ink-900">Top astrologers</h2>
            <Link href="/admin/astrologers" className="text-sm font-semibold underline underline-offset-4">All</Link>
          </div>
          <ul className="space-y-1">
            {d.topAstrologers.map((a, i) => (
              <li key={a._id}>
                <Link href={`/admin/astrologers/${a._id}`} className="flex items-center gap-3 rounded-2xl p-2.5 hover:bg-fundo">
                  <span className="w-5 text-center text-sm font-semibold text-ink-600 tabular">{i + 1}</span>
                  <Avatar name={a.displayName} photo={a.photoUrl} size={40} online={a.isOnline} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink-900">{a.displayName}</p>
                    <p className="truncate text-xs text-ink-600">{a.specializations.map(humanize).join(' · ')}</p>
                  </div>
                  <div className="text-right"><Stars value={a.rating} /><p className="text-xs text-ink-600 tabular">{a.consultationCount.toLocaleString('en-IN')} sessions</p></div>
                </Link>
              </li>
            ))}
          </ul>
        </Card>}
      </div>
    </>
  );
}
