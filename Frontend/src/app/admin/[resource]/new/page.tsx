import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getResource } from '@/lib/admin/resources';
import { Skeleton } from '@/components/ui';
import { RequirePermission } from '@/components/session/require-permission';
import { moduleKey } from '@/lib/permissions';
import { NewForm } from './new-form';

async function New({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const r = getResource(resource);
  if (!r?.fields || r.canCreate === false) notFound();
  return <RequirePermission module={moduleKey(r.api)} action="WRITE" userType={r.fixedQuery?.userType}><NewForm slug={r.slug} /></RequirePermission>;
}

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function NewResourcePage({ params }: PageProps<'/admin/[resource]/new'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96 max-w-4xl" />}>
      <New params={params} />
    </Suspense>
  );
}
