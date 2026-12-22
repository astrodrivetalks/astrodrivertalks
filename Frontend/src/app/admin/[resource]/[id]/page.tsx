import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Trash2 } from 'lucide-react';
import { getResource, type ResourceConfig } from '@/lib/admin/resources';
import { deleteResource, saveResource } from '@/app/actions/admin';
import { authedApi } from '@/lib/api/authed';
import { ApiError } from '@/lib/api/client';
import { Alert, Button, Card, Skeleton, StatusBadge } from '@/components/ui';
import { PageHeader } from '@/components/admin/page-header';
import { ResourceForm } from '@/components/admin/resource-form';
import { loadRefOptions } from '@/components/admin/ref-options';
import { Cell, getPath } from '@/components/admin/cell';
import { TicketThread } from '@/components/admin/ticket-thread';
import { formatDateTime } from '@/lib/format';

function Summary({ r, record }: { r: ResourceConfig; record: Record<string, unknown> }) {
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-sm font-semibold tracking-wide text-ink-600 uppercase">Details</h2>
      <dl className="space-y-3 text-sm">
        {r.columns.map((c) => (
          <div key={c.key} className="flex items-start justify-between gap-4">
            <dt className="text-ink-600">{c.label}</dt>
            <dd className="text-right"><Cell row={record} col={c} /></dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-ink-600">Created</dt><dd>{formatDateTime(record.createdAt as string)}</dd></div>
        {record.updatedAt ? <div className="flex justify-between gap-4"><dt className="text-ink-600">Updated</dt><dd>{formatDateTime(record.updatedAt as string)}</dd></div> : null}
        <div className="flex justify-between gap-4"><dt className="text-ink-600">ID</dt><dd className="font-mono text-xs">{String(record._id)}</dd></div>
      </dl>
    </Card>
  );
}

async function Edit({ params, searchParams }: { params: Promise<{ resource: string; id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const [{ resource, id }, sp] = await Promise.all([params, searchParams]);
  const r = getResource(resource);
  if (!r) notFound();
  let record: Record<string, unknown>;
  try {
    record = await authedApi<Record<string, unknown>>(`/admin/${r.api}/${id}`, {}, `/admin/${r.slug}/${id}`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound();
    throw err;
  }
  const editable = r.fields && r.canEdit !== false;
  const refOptions = editable ? await loadRefOptions(r.fields!) : {};
  const title = String(getPath(record, r.titleKey) ?? r.singular);

  return (
    <>
      <PageHeader
        title={title}
        description={r.singular}
        crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.label, href: `/admin/${r.slug}` }, { label: title }]}
        actions={record.status !== undefined ? <StatusBadge value={record.status} /> : undefined}
      />
      {sp.replied && <div className="mb-4"><Alert tone="success">Reply sent to the customer.</Alert></div>}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {editable ? (
            <Card className="p-6 md:p-8">
              <ResourceForm fields={r.fields!} values={record} action={saveResource.bind(null, r.slug, id)} cancelHref={`/admin/${r.slug}`} isEdit refOptions={refOptions} />
            </Card>
          ) : (
            <Card className="p-6"><pre className="overflow-x-auto text-xs text-ink-800">{JSON.stringify(record, null, 2)}</pre></Card>
          )}
          {r.slug === 'tickets' && <TicketThread id={id} messages={(record.messages as never[]) ?? []} />}
        </div>
        <div className="space-y-6">
          <Summary r={r} record={record} />
          {r.canDelete !== false && editable && (
            <Card className="p-6">
              <h2 className="mb-2 text-sm font-semibold text-ink-900">Delete {r.singular.toLowerCase()}</h2>
              <p className="mb-4 text-sm text-ink-600">This permanently removes the record. It is recorded in the audit log.</p>
              <form action={deleteResource.bind(null, r.slug, id)}>
                <Button variant="danger" size="sm" type="submit"><Trash2 size={16} /> Delete</Button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

export default function EditResourcePage({ params, searchParams }: PageProps<'/admin/[resource]/[id]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-[480px]" />}>
      <Edit params={params} searchParams={searchParams as Promise<Record<string, string | undefined>>} />
    </Suspense>
  );
}
