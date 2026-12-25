import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { ChevronLeft } from 'lucide-react';
import { RequirePermission } from '@/components/session/require-permission';
import { Skeleton } from '@/components/ui';
import { SessionView } from './session-view';

export const metadata: Metadata = { title: 'Consultation' };

async function SessionFor({ params }: { params: Promise<{ id: string }> }) {
  return <RequirePermission module="APP_CONSULTATIONS"><SessionView id={(await params).id} /></RequirePermission>;
}

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function ConsultationPage({ params }: PageProps<'/account/consultations/[id]'>) {
  return (
    <>
      <Link href="/account/consultations" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-800 hover:text-ink-900"><ChevronLeft size={16} aria-hidden /> Consultations</Link>
      <Suspense fallback={<Skeleton className="h-[480px]" />}><SessionFor params={params} /></Suspense>
    </>
  );
}
