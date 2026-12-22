import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountTitle } from '@/components/site/account-title';
import { ButtonLink, Skeleton } from '@/components/ui';
import { List } from './list';

export const metadata: Metadata = { title: 'Consultations' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function ConsultationsPage() {
  return (
    <>
      <AccountTitle title="Consultations" sub="Upcoming and past sessions." action={<ButtonLink href="/astrologers" size="sm">Book new</ButtonLink>} />
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}><List /></Suspense>
    </>
  );
}
