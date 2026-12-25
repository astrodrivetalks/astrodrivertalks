'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { getResource, type Filter, type ResourceConfig } from '@/lib/admin/resources';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { Paged } from '@/lib/api/errors';
import { Alert, Card, EmptyState, Skeleton, cx } from '@/components/ui';
import { Cell } from '@/components/admin/cell';
import { NewButton } from '@/components/admin/new-button';
import { humanize } from '@/lib/format';

type SP = Record<string, string | string[] | undefined>;
const TABLE_SKELETON = <Card className="p-4"><Skeleton className="mb-3 h-10" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mb-2 h-12" />)}</Card>;

export function ResourceTable({ slug }: { slug: string }) {
  const r = getResource(slug)!;
  const search = useSearchParams();
  const params: SP = Object.fromEntries(search.entries());
  const qs = new URLSearchParams(r.fixedQuery);
  const page = Math.max(1, Number(params.page ?? 1));
  qs.set('page', String(page));
  qs.set('limit', '20');
  for (const k of ['q', ...(r.filters?.map((f) => f.key) ?? [])]) {
    const v = params[k];
    if (typeof v === 'string' && v) qs.set(k, v);
  }
  const q = useApi<Paged<Record<string, unknown>>>(`/admin/${r.listApi ?? r.api}?${qs}`);
  return (
    <>
      {r.filters?.filter((f) => f.tabs).map((f) => <FilterTabs key={f.key} f={f} slug={r.slug} params={params} />)}
      <QueryView q={q} skeleton={TABLE_SKELETON}>{(data) => <Table r={r} params={params} page={page} data={data} />}</QueryView>
    </>
  );
}

/** A filter as tabs. Changing tab keeps the search and other filters, and starts at page 1. */
function FilterTabs({ f, slug, params }: { f: Filter; slug: string; params: SP }) {
  const current = f.options.find((o) => o === params[f.key]) ?? '';
  const href = (value: string) => {
    const q = new URLSearchParams(Object.entries(params).filter(([k, v]) => typeof v === 'string' && v && ![f.key, 'page', 'saved', 'deleted'].includes(k)) as [string, string][]);
    if (value) q.set(f.key, value);
    return `/admin/${slug}${q.size ? `?${q}` : ''}`;
  };
  return (
    <nav aria-label={f.label} className="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1">
      {['', ...f.options].map((o) => (
        <Link key={o} href={href(o)} aria-current={o === current ? 'page' : undefined}
          className={cx('rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap', o === current ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-fundo hover:text-ink-900')}>
          {o ? humanize(o) : 'All'}
        </Link>
      ))}
    </nav>
  );
}

function Table({ r, params, page, data }: { r: ResourceConfig; params: SP; page: number; data: Paged<Record<string, unknown>> }) {
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const link = (p: number) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => typeof v === 'string') as [string, string][]);
    q.set('page', String(p));
    return `/admin/${r.slug}?${q}`;
  };
  const canOpen = r.canEdit !== false;
  const tabs = (r.filters ?? []).filter((f) => f.tabs && params[f.key]).map((f) => [f.key, String(params[f.key])]);
  const clearHref = `/admin/${r.slug}${tabs.length ? `?${new URLSearchParams(tabs)}` : ''}`; // stays on the open tab
  // User Management also lists astrologers without an account. They open the same form, by the id of their profile.
  const open = (row: Record<string, unknown>) => `/admin/${r.slug}/${row._id}${row.kind === 'astrologer' ? '?account=none' : ''}`;

  return (
    <>
      {(params.saved || params.deleted) && (
        <div className="mb-4"><Alert tone="success">{params.saved ? `${r.singular} saved.` : `${r.singular} deleted.`}</Alert></div>
      )}
      <Card className="overflow-hidden">
        <form className="flex flex-wrap items-center gap-3 border-b border-line p-4" role="search">
          <div className="relative min-w-60 flex-1">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-600" />
            <input name="q" defaultValue={typeof params.q === 'string' ? params.q : ''} placeholder={r.searchPlaceholder ?? `Search ${r.label.toLowerCase()}…`} aria-label="Search"
              className="h-10 w-full rounded-full border border-line bg-fundo pr-4 pl-10 text-sm focus:border-ink-900 focus:bg-surface focus:outline-none" />
          </div>
          {tabs.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          {r.filters?.filter((f) => !f.tabs).map((f) => (
            <select key={f.key} name={f.key} defaultValue={typeof params[f.key] === 'string' ? (params[f.key] as string) : ''} aria-label={f.label}
              className="h-10 rounded-full border border-line bg-surface px-4 text-sm text-ink-800 focus:border-ink-900 focus:outline-none">
              <option value="">{f.label}: all</option>
              {f.options.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}
            </select>
          ))}
          <button className="h-10 rounded-full bg-ink-900 px-5 text-sm font-semibold text-white hover:bg-ink-800">Apply</button>
          {Object.keys(params).some((k) => k !== 'page' && !tabs.some(([t]) => t === k) && params[k]) && (
            <Link href={clearHref} className="text-sm font-medium text-ink-600 underline underline-offset-4 hover:text-ink-900">Clear</Link>
          )}
        </form>

        {data.items.length === 0 ? (
          <EmptyState title={`No ${r.label.toLowerCase()} found`} description="Try a different search or filter."
            action={<NewButton slug={r.slug} size="sm" />} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-fundo/60 text-left">
                  {r.columns.map((c) => (
                    <th key={c.key} scope="col" className={`px-4 py-3 text-xs font-semibold tracking-wide text-ink-600 uppercase ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>
                  ))}
                  {canOpen && <th className="w-10"><span className="sr-only">Open</span></th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={String(row._id)} className="group border-b border-line last:border-0 hover:bg-primary-50/60">
                    {r.columns.map((c, i) => (
                      <td key={c.key} className={`px-4 py-3 align-middle ${c.align === 'right' ? 'text-right' : ''}`}>
                        {i === 0 && canOpen ? <Link href={open(row)} className="hover:underline"><Cell row={row} col={c} /></Link> : <Cell row={row} col={c} />}
                      </td>
                    ))}
                    {canOpen && (
                      <td className="px-3 text-right">
                        <Link href={open(row)} className="inline-flex rounded-full p-1.5 text-ink-400 group-hover:text-ink-900" aria-label={`Open ${r.singular}`}>
                          <ChevronRight size={18} />
                        </Link>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-ink-600">
          <span className="tabular">{data.total.toLocaleString('en-IN')} {data.total === 1 ? 'record' : 'records'}</span>
          <div className="flex items-center gap-2">
            <span className="tabular">Page {page} of {pages}</span>
            <Link aria-disabled={page <= 1} href={link(Math.max(1, page - 1))} className={`rounded-full border border-line p-1.5 ${page <= 1 ? 'pointer-events-none opacity-40' : 'hover:bg-fundo'}`} aria-label="Previous page"><ChevronLeft size={16} /></Link>
            <Link aria-disabled={page >= pages} href={link(Math.min(pages, page + 1))} className={`rounded-full border border-line p-1.5 ${page >= pages ? 'pointer-events-none opacity-40' : 'hover:bg-fundo'}`} aria-label="Next page"><ChevronRight size={16} /></Link>
          </div>
        </div>
      </Card>
    </>
  );
}
