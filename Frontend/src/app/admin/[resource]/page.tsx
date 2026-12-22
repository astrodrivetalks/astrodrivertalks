import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ChevronLeft, ChevronRight, Plus, Search } from 'lucide-react';
import { getResource, type ResourceConfig } from '@/lib/admin/resources';
import { authedApi } from '@/lib/api/authed';
import type { Paged } from '@/lib/api/client';
import { Alert, ButtonLink, Card, EmptyState, Skeleton } from '@/components/ui';
import { PageHeader } from '@/components/admin/page-header';
import { Cell } from '@/components/admin/cell';
import { humanize } from '@/lib/format';

type SP = Record<string, string | string[] | undefined>;

async function ResourceTable({ r, sp }: { r: ResourceConfig; sp: Promise<SP> }) {
  const params = await sp;
  const qs = new URLSearchParams(r.fixedQuery);
  const page = Math.max(1, Number(params.page ?? 1));
  qs.set('page', String(page));
  qs.set('limit', '20');
  for (const k of ['q', ...(r.filters?.map((f) => f.key) ?? [])]) {
    const v = params[k];
    if (typeof v === 'string' && v) qs.set(k, v);
  }
  const data = await authedApi<Paged<Record<string, unknown>>>(`/admin/${r.api}?${qs}`, {}, `/admin/${r.slug}`);
  const pages = Math.max(1, Math.ceil(data.total / data.limit));
  const link = (p: number) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => typeof v === 'string') as [string, string][]);
    q.set('page', String(p));
    return `/admin/${r.slug}?${q}`;
  };
  const canOpen = r.canEdit !== false;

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
          {r.filters?.map((f) => (
            <select key={f.key} name={f.key} defaultValue={typeof params[f.key] === 'string' ? (params[f.key] as string) : ''} aria-label={f.label}
              className="h-10 rounded-full border border-line bg-surface px-4 text-sm text-ink-800 focus:border-ink-900 focus:outline-none">
              <option value="">{f.label}: all</option>
              {f.options.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}
            </select>
          ))}
          <button className="h-10 rounded-full bg-ink-900 px-5 text-sm font-semibold text-white hover:bg-ink-800">Apply</button>
          {Object.keys(params).some((k) => k !== 'page' && params[k]) && (
            <Link href={`/admin/${r.slug}`} className="text-sm font-medium text-ink-600 underline underline-offset-4 hover:text-ink-900">Clear</Link>
          )}
        </form>

        {data.items.length === 0 ? (
          <EmptyState title={`No ${r.label.toLowerCase()} found`} description="Try a different search or filter."
            action={r.canCreate !== false && r.fields ? <ButtonLink href={`/admin/${r.slug}/new`} size="sm"><Plus size={16} /> New {r.singular.toLowerCase()}</ButtonLink> : undefined} />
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
                        {i === 0 && canOpen ? <Link href={`/admin/${r.slug}/${row._id}`} className="hover:underline"><Cell row={row} col={c} /></Link> : <Cell row={row} col={c} />}
                      </td>
                    ))}
                    {canOpen && (
                      <td className="px-3 text-right">
                        <Link href={`/admin/${r.slug}/${row._id}`} className="inline-flex rounded-full p-1.5 text-ink-400 group-hover:text-ink-900" aria-label={`Open ${r.singular}`}>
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

async function Page({ params, searchParams }: { params: Promise<{ resource: string }>; searchParams: Promise<SP> }) {
  const { resource } = await params;
  const r = getResource(resource);
  if (!r) notFound();
  return (
    <>
      <PageHeader
        title={r.label}
        description={r.description}
        crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.group }, { label: r.label }]}
        actions={r.canCreate !== false && r.fields ? <ButtonLink href={`/admin/${r.slug}/new`}><Plus size={18} /> New {r.singular.toLowerCase()}</ButtonLink> : undefined}
      />
      <Suspense fallback={<Card className="p-4"><Skeleton className="mb-3 h-10" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mb-2 h-12" />)}</Card>}>
        <ResourceTable r={r} sp={searchParams} />
      </Suspense>
    </>
  );
}

export default function ResourcePage(props: PageProps<'/admin/[resource]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Page params={props.params} searchParams={props.searchParams as Promise<SP>} />
    </Suspense>
  );
}
