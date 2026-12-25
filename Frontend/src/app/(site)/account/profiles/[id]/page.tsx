import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ChevronLeft } from 'lucide-react';
import { Skeleton } from '@/components/ui';
import { RequirePermission } from '@/components/session/require-permission';
import { Edit } from './edit';

export const metadata: Metadata = { title: 'Edit birth profile' };

async function EditFor({ params }: { params: Promise<{ id: string }> }) {
  return <RequirePermission module="APP_BIRTH_PROFILES"><Edit id={(await params).id} /></RequirePermission>;
}

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function EditProfilePage({ params }: PageProps<'/account/profiles/[id]'>) {
  return (
    <>
      <Link href="/account/profiles" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-800 hover:text-ink-900"><ChevronLeft size={16} /> Birth profiles</Link>
      <Suspense fallback={<Skeleton className="h-[600px]" />}><EditFor params={params} /></Suspense>
    </>
  );
}
