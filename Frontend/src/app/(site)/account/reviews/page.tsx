import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AstrologerOnly } from '@/components/astrologer/astrologer-only';
import { AccountTitle } from '@/components/site/account-title';
import { Skeleton } from '@/components/ui';
import { Reviews } from './views';

export const metadata: Metadata = { title: 'My reviews' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function ReviewsPage() {
  return (
    <>
      <AccountTitle title="My reviews" sub="What customers say after a session. They show on your public page." />
      <AstrologerOnly module="APP_ASTRO_REVIEWS"><Suspense fallback={<Skeleton className="h-96" />}><Reviews /></Suspense></AstrologerOnly>
    </>
  );
}
