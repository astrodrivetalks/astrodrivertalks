import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getResource } from '@/lib/admin/resources';
import { saveResource } from '@/app/actions/admin';
import { Card, Skeleton } from '@/components/ui';
import { PageHeader } from '@/components/admin/page-header';
import { ResourceForm } from '@/components/admin/resource-form';
import { loadRefOptions } from '@/components/admin/ref-options';

async function NewForm({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const r = getResource(resource);
  if (!r?.fields || r.canCreate === false) notFound();
  const refOptions = await loadRefOptions(r.fields);
  return (
    <>
      <PageHeader title={`New ${r.singular.toLowerCase()}`} crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.label, href: `/admin/${r.slug}` }, { label: 'New' }]} />
      <Card className="max-w-4xl p-6 md:p-8">
        <ResourceForm fields={r.fields} action={saveResource.bind(null, r.slug, null)} cancelHref={`/admin/${r.slug}`} isEdit={false} refOptions={refOptions} />
      </Card>
    </>
  );
}

export default function NewResourcePage({ params }: PageProps<'/admin/[resource]/new'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96 max-w-4xl" />}>
      <NewForm params={params} />
    </Suspense>
  );
}
