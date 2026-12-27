'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Fragment, useState, type FormEvent } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { QueryView } from '@/components/session/query-view';
import { Avatar, Badge, Card, EmptyState, Skeleton, cx, type Tone } from '@/components/ui';
import type { Paged } from '@/lib/api/errors';
import { useApi } from '@/lib/api/use-api';
import { formatDateTime, humanize } from '@/lib/format';
import { go } from '@/lib/nav';

const CRUD = ['create', 'update', 'delete'] as const;
type Crud = (typeof CRUD)[number];
const SOURCES = ['portal', 'mobile'] as const;
type Source = (typeof SOURCES)[number];
type Counts = Record<Crud, number>;

interface PageRow { key: string; label: string; app: 'admin' | 'app'; portal: Counts; mobile: Counts; failed: number }
interface Summary { groups: { name: string; pages: PageRow[] }[]; totals: { portal: Counts; mobile: Counts; failed: number } }
interface Change { field: string; from?: unknown; to?: unknown }
interface Entry {
  _id: string; createdAt: string; actorName?: string; actorId?: { name?: string; photoUrl?: string }; actorType?: string; actorRoles?: string[];
  action: string; crud?: Crud; module?: string; group?: string; resourceType: string; resourceId?: string; resourceLabel?: string;
  changes?: (Change | string)[]; outcome?: string; statusCode?: number; source?: Source; platform?: string; page?: string; ip?: string;
}

const PERIODS = [['today', 'Today'], ['7d', 'Last 7 days'], ['30d', 'Last 30 days'], ['90d', 'Last 90 days'], ['all', 'All time']] as const;
const CRUD_TONE: Record<Crud, Tone> = { create: 'success', update: 'primary', delete: 'danger' };
const PLATFORM: Record<string, string> = { web: 'Web', android: 'Android', ios: 'iOS' };
const FILTERS = ['group', 'module', 'crud', 'source', 'outcome', 'q'] as const;
type Params = Partial<Record<(typeof FILTERS)[number] | 'view' | 'period' | 'page', string>>;

const SKELETON = <Card className="p-4">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="mb-2 h-10" />)}</Card>;
const sum = (c: Counts) => CRUD.reduce((n, k) => n + c[k], 0);
const n = (v: number) => v.toLocaleString('en-IN');
const url = (p: Params) => {
  const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
  return `/admin/audit-logs${q.size ? `?${q}` : ''}`;
};

export function AuditView() {
  const params: Params = Object.fromEntries(useSearchParams().entries());
  const period = params.period ?? '7d';
  const log = params.view === 'log';
  const summary = useApi<Summary>(`/admin/audit-logs/summary?period=${encodeURIComponent(period)}`);
  const tab = 'rounded-full px-4 py-2 text-sm font-semibold transition-colors';

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Audit views" className="flex gap-1 rounded-full border border-line bg-surface p-1">
          <Link href={url({ period })} aria-current={log ? undefined : 'page'} className={cx(tab, log ? 'text-ink-600 hover:bg-fundo' : 'bg-ink-900 text-white')}>By category</Link>
          <Link href={url({ period, view: 'log' })} aria-current={log ? 'page' : undefined} className={cx(tab, log ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-fundo')}>All entries</Link>
        </nav>
        <Select label="Period" value={period} onChange={(v) => go(url({ ...params, period: v, page: undefined }))} options={PERIODS} />
      </div>
      {log
        ? <Log params={params} period={period} summary={summary.data} />
        : <QueryView q={summary} skeleton={SKELETON}>{(data) => <ByCategory data={data} period={period} />}</QueryView>}
    </>
  );
}

function Select({ label, value, onChange, options, all }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[]; all?: boolean }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className="h-10 max-w-full min-w-0 grow rounded-full border border-line bg-surface px-4 sm:grow-0 text-sm text-ink-800 focus:border-ink-900 focus:outline-none">
      {all && <option value="">{label}: all</option>}
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}

// ───────── By category: every page, portal and mobile side by side ─────────

function ByCategory({ data, period }: { data: Summary; period: string }) {
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const toggle = (name: string) => setClosed((s) => { const next = new Set(s); if (!next.delete(name)) next.add(name); return next; });
  const total = (pages: PageRow[], s: Source, c: Crud) => pages.reduce((t, p) => t + p[s][c], 0);
  const head = 'px-3 py-2 text-right text-xs font-semibold text-ink-600';

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Successful actions on every page, split into portal and mobile</caption>
          <thead className="bg-fundo/60">
            <tr>
              <th rowSpan={2} scope="col" className="sticky left-0 border-b border-line bg-fundo px-4 py-2 text-left text-xs font-semibold text-ink-600">Category and page</th>
              <th colSpan={3} scope="colgroup" className="border-l border-line px-3 pt-3 text-center text-sm font-semibold text-ink-900">Portal <span className="tabular font-normal text-ink-600">{n(sum(data.totals.portal))}</span></th>
              <th colSpan={3} scope="colgroup" className="border-l border-line px-3 pt-3 text-center text-sm font-semibold text-ink-900">Mobile <span className="tabular font-normal text-ink-600">{n(sum(data.totals.mobile))}</span></th>
              <th rowSpan={2} scope="col" className={cx(head, 'border-b border-l border-line')}>Failed</th>
            </tr>
            <tr className="border-b border-line">
              {SOURCES.map((s) => CRUD.map((c, i) => <th key={s + c} scope="col" className={cx(head, i === 0 && 'border-l border-line')}>{humanize(c)}</th>))}
            </tr>
          </thead>
          {data.groups.map((g) => {
            const open = !closed.has(g.name);
            return (
              <tbody key={g.name}>
                <tr className="border-b border-line bg-primary-50/60 font-semibold">
                  <th scope="rowgroup" className="sticky left-0 min-w-36 bg-primary-50 px-3 py-2.5 text-left sm:px-4">
                    <button type="button" onClick={() => toggle(g.name)} aria-expanded={open} className="flex items-center gap-2 text-left text-ink-900 sm:whitespace-nowrap">
                      <ChevronDown size={16} aria-hidden className={cx('text-ink-600 transition-transform', !open && '-rotate-90')} />
                      {g.name} <span className="hidden font-normal text-ink-600 sm:inline">{g.pages.length} {g.pages.length === 1 ? 'page' : 'pages'}</span>
                    </button>
                  </th>
                  {SOURCES.map((s) => CRUD.map((c, i) => (
                    <Count key={s + c} first={i === 0} value={total(g.pages, s, c)} href={url({ view: 'log', period, group: g.name, source: s, crud: c, outcome: 'success' })} label={`${g.name}, ${s}, ${c}`} />
                  )))}
                  <Count first danger value={g.pages.reduce((t, p) => t + p.failed, 0)} href={url({ view: 'log', period, group: g.name, outcome: 'failed' })} label={`${g.name}, failed`} />
                </tr>
                {open && g.pages.map((p) => (
                  <tr key={p.key} className="border-b border-line hover:bg-fundo/60">
                    <th scope="row" className="sticky left-0 bg-surface py-2.5 pr-3 pl-9 text-left font-normal sm:pr-4 sm:pl-10 sm:whitespace-nowrap">
                      <Link href={url({ view: 'log', period, module: p.key })} className="text-ink-800 hover:underline">{p.label}</Link>
                    </th>
                    {SOURCES.map((s) => CRUD.map((c, i) => (
                      <Count key={s + c} first={i === 0} value={p[s][c]}
                        href={url({ view: 'log', period, module: p.key, source: s, crud: c, outcome: 'success' })} label={`${p.label}, ${s}, ${c}`} />
                    )))}
                    <Count first danger value={p.failed} href={url({ view: 'log', period, module: p.key, outcome: 'failed' })} label={`${p.label}, failed`} />
                  </tr>
                ))}
              </tbody>
            );
          })}
        </table>
      </div>
      <p className="px-4 py-3 text-xs text-ink-600">
        Select a number to see its entries. Viewing a page is not logged.
      </p>
    </Card>
  );
}

function Count({ value, href, label, first, danger }: { value: number; href: string; label: string; first?: boolean; danger?: boolean }) {
  return (
    <td className={cx('tabular px-3 py-2.5 text-right', first && 'border-l border-line')}>
      {value ? <Link href={href} aria-label={`${label}: ${value}`} className={cx('font-medium underline-offset-4 hover:underline', danger ? 'text-danger' : 'text-ink-900')}>{n(value)}</Link>
          : <span className="text-ink-400">0</span>}
    </td>
  );
}

// ───────── All entries ─────────

function Log({ params, period, summary }: { params: Params; period: string; summary?: Summary }) {
  const page = Math.max(1, Number(params.page) || 1);
  const qs = new URLSearchParams({ period, page: String(page), limit: '20' });
  for (const k of FILTERS) if (params[k]) qs.set(k, params[k]);
  const q = useApi<Paged<Entry>>(`/admin/audit-logs?${qs}`);
  const set = (p: Params) => go(url({ ...params, ...p, page: undefined }));
  const search = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); set({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() }); };

  const groups = summary?.groups ?? [];
  const pages = groups.filter((g) => !params.group || g.name === params.group).flatMap((g) => g.pages.map((p) => ({ ...p, group: g.name })));
  // Some labels exist in both apps (e.g. Consultations), so say which one is meant.
  const pageLabel = (p: PageRow) => (p.app === 'app' && p.key !== 'AUTH' ? `${p.label} (customer)` : p.label);
  const labels = new Map(groups.flatMap((g) => g.pages.map((p) => [p.key, p.label] as const)));

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b border-line p-4">
        <form role="search" onSubmit={search} className="relative min-w-0 flex-1 basis-full sm:basis-60">
          <Search size={16} aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-600" />
          <input key={params.q ?? ''} name="q" defaultValue={params.q} placeholder="Search user, record or action" aria-label="Search audit entries"
            className="h-10 w-full rounded-full border border-line bg-fundo pr-4 pl-10 text-sm focus:border-ink-900 focus:bg-surface focus:outline-none" />
        </form>
        <Select all label="Source" value={params.source ?? ''} onChange={(v) => set({ source: v })} options={SOURCES.map((s) => [s, humanize(s)])} />
        <Select all label="Category" value={params.group ?? ''} onChange={(v) => set({ group: v, module: undefined })} options={groups.map((g) => [g.name, g.name])} />
        <Select all label="Page" value={params.module ?? ''} onChange={(v) => set({ module: v })} options={pages.map((p) => [p.key, pageLabel(p)])} />
        <Select all label="Action" value={params.crud ?? ''} onChange={(v) => set({ crud: v })} options={CRUD.map((c) => [c, humanize(c)])} />
        <Select all label="Result" value={params.outcome ?? ''} onChange={(v) => set({ outcome: v })} options={[['success', 'Success'], ['failed', 'Failed']]} />
        {FILTERS.some((k) => params[k]) && <Link href={url({ view: 'log', period })} className="text-sm font-medium text-ink-600 underline underline-offset-4 hover:text-ink-900">Clear</Link>}
      </div>
      <QueryView q={q} skeleton={<div className="p-4"><Skeleton className="h-96" /></div>}>
        {(data) => <Entries data={data} labels={labels} page={page} link={(p) => url({ ...params, page: String(p) })} />}
      </QueryView>
    </Card>
  );
}

function Entries({ data, labels, page, link }: { data: Paged<Entry>; labels: Map<string, string>; page: number; link: (p: number) => string }) {
  const [open, setOpen] = useState<string | null>(null);
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const arrow = 'rounded-full border border-line p-1.5';
  if (!data.items.length) return <EmptyState title="No entries found" description="Try a longer period or fewer filters." />;

  return (
    <div className="@container">
      <div className="overflow-x-auto">
        {/* Where the table wouldn't fit, each entry is stacked: who and what first, then the rest. */}
        <table className="w-full text-sm @max-3xl:block">
          <thead className="@max-3xl:hidden">
            <tr className="border-b border-line bg-fundo/60 text-left">
              {['Time', 'User', 'Action', 'Category and page', 'Record', 'Source'].map((h) => <th key={h} scope="col" className="px-4 py-3 text-xs font-semibold text-ink-600">{h}</th>)}
              <th className="w-10"><span className="sr-only">Details</span></th>
            </tr>
          </thead>
          <tbody className="@max-3xl:block">
            {data.items.map((e) => {
              const expanded = open === e._id;
              const role = e.actorRoles?.length ? e.actorRoles : e.actorType ? [e.actorType] : [];
              return (
                <Fragment key={e._id}>
                  <tr className="border-b border-line align-top hover:bg-primary-50/60 @max-3xl:grid @max-3xl:grid-cols-[minmax(0,1fr)_auto] @max-3xl:py-3 @max-3xl:*:py-1">
                    <td className="px-4 py-3 whitespace-nowrap text-ink-800 @max-3xl:order-7 @max-3xl:text-xs">{formatDateTime(e.createdAt)}</td>
                    <td className="px-4 py-3 @max-3xl:order-1">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={e.actorName ?? e.actorId?.name ?? (e.actorType === 'guest' ? 'Guest' : undefined)} photo={e.actorId?.photoUrl} size={32} />
                        <div>
                          <div className="font-semibold text-ink-900">{e.actorName ?? e.actorId?.name ?? (e.actorType === 'guest' ? 'Guest' : '—')}</div>
                          {e.actorType !== 'guest' && <div className="text-xs text-ink-600">{role.map((r) => humanize(r.toLowerCase())).join(', ')}</div>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap @max-3xl:order-4 @max-3xl:text-right">
                      {e.crud ? <Badge tone={CRUD_TONE[e.crud]}>{humanize(e.crud)}</Badge> : <span className="font-mono text-xs">{e.action}</span>}
                      {e.outcome === 'failed' && <Badge tone="danger" className="ml-1">Failed</Badge>}
                    </td>
                    <td className="px-4 py-3 @max-3xl:order-3">
                      <div className="text-ink-900">{(e.module && labels.get(e.module)) ?? humanize(e.resourceType)}</div>
                      <div className="text-xs text-ink-600">{e.group}</div>
                    </td>
                    <td className="max-w-56 px-4 py-3 @max-3xl:order-5 @max-3xl:col-span-2 @max-3xl:max-w-none @max-3xl:[overflow-wrap:anywhere]">
                      {e.resourceLabel ? <span className="break-words text-ink-800">{e.resourceLabel}</span>
                        : e.resourceId ? <span className="font-mono text-xs text-ink-600">{e.resourceId}</span>
                          : <span className="text-ink-600">—</span>}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-800 @max-3xl:order-8 @max-3xl:text-right @max-3xl:text-xs">{e.source ? humanize(e.source) : '—'}{e.source === 'mobile' && e.platform && <span className="text-ink-600"> · {PLATFORM[e.platform]}</span>}</td>
                    <td className="px-3 py-2.5 @max-3xl:order-2 @max-3xl:text-right">
                      <button type="button" onClick={() => setOpen(expanded ? null : e._id)} aria-expanded={expanded} aria-label={`Details of ${e.action}`} className="rounded-full p-1.5 text-ink-600 hover:bg-fundo hover:text-ink-900">
                        <ChevronDown size={18} aria-hidden className={cx('transition-transform', expanded && 'rotate-180')} />
                      </button>
                    </td>
                  </tr>
                  {expanded && <tr className="border-b border-line bg-fundo/60 @max-3xl:block"><td colSpan={7} className="px-4 py-4 @max-3xl:block"><Details e={e} /></td></tr>}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-ink-600">
        <span className="tabular">{n(data.total)} {data.total === 1 ? 'entry' : 'entries'}</span>
        <div className="flex items-center gap-2">
          <span className="tabular">Page {page} of {pages}</span>
          <Link aria-disabled={page <= 1} href={link(Math.max(1, page - 1))} className={cx(arrow, page <= 1 ? 'pointer-events-none opacity-40' : 'hover:bg-fundo')} aria-label="Previous page"><ChevronLeft size={16} /></Link>
          <Link aria-disabled={page >= pages} href={link(Math.min(pages, page + 1))} className={cx(arrow, page >= pages ? 'pointer-events-none opacity-40' : 'hover:bg-fundo')} aria-label="Next page"><ChevronRight size={16} /></Link>
        </div>
      </div>
    </div>
  );
}

const show = (v: unknown) => (v === undefined || v === null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v));

function Details({ e }: { e: Entry }) {
  // Entries written before values were recorded hold field names only.
  const changes = (e.changes ?? []).map((c): Change => (typeof c === 'string' ? { field: c } : c));
  const facts = [['Action', e.action], ['Role type', e.actorType && humanize(e.actorType)], ['Record ID', e.resourceId], ['Opened from', e.page], ['IP address', e.ip], ['Response', e.statusCode]] as const;
  return (
    <div className="space-y-4">
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {facts.map(([k, v]) => (v ? <div key={k}><dt className="text-xs text-ink-600">{k}</dt><dd className="break-all text-ink-900">{v}</dd></div> : null))}
      </dl>
      {changes.length > 0 && (
        <table className="w-full max-w-4xl table-fixed overflow-hidden rounded-xl border border-line bg-surface text-left">
          <thead><tr className="border-b border-line text-xs text-ink-600">{['Field', 'Previous value', 'New value'].map((h) => <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {changes.map((c) => (
              <tr key={c.field} className="border-b border-line align-top last:border-0">
                <th scope="row" className="px-3 py-2 font-medium break-words text-ink-900">{c.field}</th>
                <td className="px-3 py-2 break-words text-ink-600">{show(c.from)}</td>
                <td className="px-3 py-2 break-words text-ink-900">{show(c.to)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
