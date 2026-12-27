'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, Eye, Pencil, Search, Trash2 } from 'lucide-react';
import { getResource, isShown, openTab, withVisibleTabs, type Filter, type ResourceConfig } from '@/lib/admin/resources';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import { toApiError } from '@/lib/api/browser';
import { go } from '@/lib/nav';
import { can, moduleKey, seesUserType } from '@/lib/permissions';
import { deleteQuestion, removeRecord } from '@/app/actions/admin';
import { useSession } from '@/components/session/session-provider';
import type { Paged } from '@/lib/api/errors';
import { Alert, Card, EmptyState, Skeleton, cx } from '@/components/ui';
import { Cell, getPath } from '@/components/admin/cell';
import { NewButton } from '@/components/admin/new-button';
import { humanize } from '@/lib/format';

type SP = Record<string, string | string[] | undefined>;
const TABLE_SKELETON = <Card className="p-4"><Skeleton className="mb-3 h-10" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mb-2 h-12" />)}</Card>;

export function ResourceTable({ slug }: { slug: string }) {
  const { user } = useSession();
  const r = withVisibleTabs(getResource(slug)!, (type) => seesUserType(user, type));
  const search = useSearchParams();
  const params: SP = Object.fromEntries(search.entries());
  for (const f of r.filters ?? []) if (f.tabs) params[f.key] = openTab(f, params[f.key]); // one tab is always open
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
  const href = (value: string) => {
    const q = new URLSearchParams(Object.entries(params).filter(([k, v]) => typeof v === 'string' && v && ![f.key, 'page', 'saved', 'deleted'].includes(k)) as [string, string][]);
    q.set(f.key, value);
    return `/admin/${slug}?${q}`;
  };
  return (
    <nav aria-label={f.label} className="mb-4 flex w-fit max-w-full gap-1 overflow-x-auto rounded-full border border-line bg-surface p-1">
      {f.options.map((o) => (
        <Link key={o} href={href(o)} aria-current={o === params[f.key] ? 'page' : undefined}
          className={cx('shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap', o === params[f.key] ? 'bg-ink-900 text-white' : 'text-ink-600 hover:bg-fundo hover:text-ink-900')}>
          {humanize(o)}
        </Link>
      ))}
    </nav>
  );
}

type Row = Record<string, unknown>;
const iconButton = 'inline-flex rounded-full p-2 text-ink-600 hover:bg-fundo disabled:opacity-40';

/** Edit (or View without permission to change) and Delete for one row, following the module's rules and the role. */
function RowActions({ r, row, href, onDeleted, onError }: { r: ResourceConfig; row: Row; href?: string; onDeleted: (name: string) => void; onError: (message: string) => void }) {
  const { user } = useSession();
  const [busy, setBusy] = useState(false);
  const key = moduleKey(r.api);
  const name = String(getPath(row, r.titleKey) || row.code || r.singular);
  // An astrologer without an account in User Management is a profile, so changing it needs that permission too.
  const canEdit = !!r.fields && can(user, key, 'WRITE') && (row.kind !== 'astrologer' || can(user, 'ASTROLOGERS', 'WRITE'));
  const target = row.kind === 'astrologer' ? 'astrologers' : r.slug; // that row is a profile, not an account
  const canDelete = r.canDelete !== false && !!r.fields && can(user, row.kind === 'astrologer' ? 'ASTROLOGERS' : key, 'DELETE')
    && !(r.slug === 'roles' && row.isSystem) && !(r.api === 'users' && (row.status === 'deleted' || row._id === user?.id));

  async function remove() {
    if (!window.confirm(deleteQuestion(row.kind === 'astrologer' ? 'astrologers' : r.api, name))) return;
    setBusy(true);
    try { await removeRecord(target, String(row._id)); onDeleted(name); }
    catch (e) { onError(toApiError(e).message); setBusy(false); }
  }
  return (
    <div className="flex justify-end gap-1">
      {href && <Link href={href} className={cx(iconButton, 'hover:text-ink-900')} aria-label={`${canEdit ? 'Edit' : 'View'} ${name}`} title={canEdit ? 'Edit' : 'View'}>{canEdit ? <Pencil size={17} aria-hidden /> : <Eye size={17} aria-hidden />}</Link>}
      {canDelete && <button type="button" onClick={remove} disabled={busy} className={cx(iconButton, 'hover:text-danger')} aria-label={`Delete ${name}`} title="Delete"><Trash2 size={17} aria-hidden /></button>}
    </div>
  );
}

function Table({ r, params, page, data }: { r: ResourceConfig; params: SP; page: number; data: Paged<Record<string, unknown>> }) {
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string }>();
  useEffect(() => () => setNotice(undefined), []); // visited pages stay in memory: don't show an old message on return
  const link = (p: number) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => typeof v === 'string') as [string, string][]);
    q.set('page', String(p));
    return `/admin/${r.slug}?${q}`;
  };
  const canOpen = r.canEdit !== false;
  const columns = r.columns.filter((c) => isShown(c, (k) => params[k]));
  const tabs = (r.filters ?? []).filter((f) => f.tabs && params[f.key]).map((f) => [f.key, String(params[f.key])]);
  const clearHref = `/admin/${r.slug}${tabs.length ? `?${new URLSearchParams(tabs)}` : ''}`; // stays on the open tab
  // User Management also lists astrologers without an account. They open the same form, by the id of their profile.
  const open = (row: Record<string, unknown>) => `/admin/${r.slug}/${row._id}${row.kind === 'astrologer' ? '?account=none' : ''}`;

  const onDeleted = (name: string) => {
    setNotice({ tone: 'success', text: `“${name}” deleted.` });
    if (data.items.length === 1 && page > 1) go(link(page - 1), { replace: true }); // that was the last row of this page
  };

  return (
    <>
      {notice && <div className="mb-4"><Alert tone={notice.tone}>{notice.text}</Alert></div>}
      {!notice && (params.saved || params.deleted) && (
        <div className="mb-4"><Alert tone="success">{params.saved ? `${r.singular} saved.` : `${r.singular} deleted.`}</Alert></div>
      )}
      <Card className="@container overflow-hidden">
        <form className="flex flex-wrap items-center gap-3 border-b border-line p-4" role="search">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-60">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-600" />
            <input name="q" defaultValue={typeof params.q === 'string' ? params.q : ''} placeholder={r.searchPlaceholder ?? `Search ${r.label.toLowerCase()}…`} aria-label="Search"
              className="h-10 w-full rounded-full border border-line bg-fundo pr-4 pl-10 text-sm focus:border-ink-900 focus:bg-surface focus:outline-none" />
          </div>
          {tabs.map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          {r.filters?.filter((f) => !f.tabs).map((f) => (
            <select key={f.key} name={f.key} defaultValue={typeof params[f.key] === 'string' ? (params[f.key] as string) : ''} aria-label={f.label}
              className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-sm text-ink-800 sm:flex-none focus:border-ink-900 focus:outline-none">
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
          <>
          {/* Cards where the table wouldn't fit: phones, and tablets in portrait. */}
          <ul className="grid grid-cols-1 gap-3 p-3 @lg:grid-cols-2 @3xl:hidden">
            {data.items.map((row) => (
              <li key={String(row._id)} className="flex min-w-0 flex-col rounded-2xl border border-line p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 break-words">
                    {canOpen ? <Link href={open(row)} className="hover:underline"><Cell row={row} col={columns[0]!} /></Link> : <Cell row={row} col={columns[0]!} />}
                  </div>
                  {canOpen && <div className="-mt-1 -mr-2 shrink-0"><RowActions r={r} row={row} href={open(row)} onDeleted={onDeleted} onError={(text) => setNotice({ tone: 'danger', text })} /></div>}
                </div>
                <dl className="mt-3 space-y-2 border-t border-line pt-3 text-sm">
                  {columns.slice(1).map((c) => (
                    <div key={c.key} className="flex items-start justify-between gap-4">
                      <dt className="shrink-0 text-ink-600">{c.label}</dt>
                      <dd className="min-w-0 text-right [overflow-wrap:anywhere]"><Cell row={row} col={c} /></dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto @3xl:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line bg-fundo/60 text-left">
                  {columns.map((c) => (
                    <th key={c.key} scope="col" className={`px-4 py-3 text-xs font-semibold tracking-wide text-ink-600 uppercase ${c.align === 'right' ? 'text-right' : ''}`}>{c.label}</th>
                  ))}
                  {canOpen && <th scope="col" className="px-4 py-3 text-right text-xs font-semibold tracking-wide text-ink-600 uppercase">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={String(row._id)} className="group border-b border-line last:border-0 hover:bg-primary-50/60">
                    {columns.map((c, i) => (
                      <td key={c.key} className={`px-4 py-3 align-middle ${c.align === 'right' ? 'text-right' : ''}`}>
                        {i === 0 && canOpen ? <Link href={open(row)} className="hover:underline"><Cell row={row} col={c} /></Link> : <Cell row={row} col={c} />}
                      </td>
                    ))}
                    {canOpen && (
                      <td className="px-3 py-1.5">
                        <RowActions r={r} row={row} href={open(row)} onDeleted={onDeleted} onError={(text) => setNotice({ tone: 'danger', text })} />
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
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
