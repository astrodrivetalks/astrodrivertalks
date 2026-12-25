import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountTitle } from '@/components/site/account-title';
import { Skeleton } from '@/components/ui';
import { AstrologerModes } from '@/components/site/astrologer-modes';
import { BookNew } from './book-new';
import { RequirePermission } from '@/components/session/require-permission';
import { List } from './list';

export const metadata: Metadata = { title: 'Consultations' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function ConsultationsPage() {
  return (
    <>
      <AccountTitle title="Consultations" sub="Upcoming and past sessions." action={<BookNew />} />
      <AstrologerModes />
      <Suspense fallback={<div className="space-y-3"><Skeleton className="h-28" /><Skeleton className="h-28" /></div>}><RequirePermission module="APP_CONSULTATIONS"><List /></RequirePermission></Suspense>
    </>
  );
}
