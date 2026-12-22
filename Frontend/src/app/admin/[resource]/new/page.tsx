import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { getResource } from '@/lib/admin/resources';
import { Skeleton } from '@/components/ui';
import { NewForm } from './new-form';

async function New({ params }: { params: Promise<{ resource: string }> }) {
  const { resource } = await params;
  const r = getResource(resource);
  if (!r?.fields || r.canCreate === false) notFound();
  return <NewForm slug={r.slug} />;
}

export default function NewResourcePage({ params }: PageProps<'/admin/[resource]/new'>) {
  return (
    <Suspense fallback={<Skeleton className="h-96 max-w-4xl" />}>
      <New params={params} />
    </Suspense>
  );
}
