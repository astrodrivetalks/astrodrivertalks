import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getResource } from '@/lib/admin/resources';
import { Skeleton } from '@/components/ui';
import { EditView } from './edit';

async function Edit({ params }: { params: Promise<{ resource: string; id: string }> }) {
  const { resource, id } = await params;
  const r = getResource(resource);
  if (!r) notFound();
  return <EditView slug={r.slug} id={id} />;
}

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function EditResourcePage({ params }: PageProps<'/admin/[resource]/[id]'>) {
  return (
    <Suspense fallback={<Skeleton className="h-[480px]" />}>
      <Edit params={params} />
    </Suspense>
  );
}
