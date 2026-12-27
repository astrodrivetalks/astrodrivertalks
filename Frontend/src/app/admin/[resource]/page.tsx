import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getResource } from '@/lib/admin/resources';
import { Card, Skeleton } from '@/components/ui';
import { RequirePermission } from '@/components/session/require-permission';
import { moduleKey } from '@/lib/permissions';
import { NewButton } from '@/components/admin/new-button';
import { PageHeader } from '@/components/admin/page-header';
import { AuditView } from '@/components/admin/audit-view';
import { ResourceTable } from './table';

async function Page({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const r = getResource(resource);
  if (!r) notFound();
  return (
    <>
      <PageHeader
        title={r.label}
        description={r.description}
        crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.group }, { label: r.label }]}
        actions={<NewButton slug={r.slug} />}
      />
      <Suspense fallback={<Card className="p-4"><Skeleton className="mb-3 h-10" />{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="mb-2 h-12" />)}</Card>}>
        <RequirePermission module={moduleKey(r.api)} userType={r.fixedQuery?.userType}>
          {r.slug === 'audit-logs' ? <AuditView /> : <ResourceTable slug={r.slug} />}
        </RequirePermission>
      </Suspense>
    </>
  );
}

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function ResourcePage(props: PageProps<'/admin/[resource]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96" />}>
      <Page params={props.params} />
    </Suspense>
  );
}
