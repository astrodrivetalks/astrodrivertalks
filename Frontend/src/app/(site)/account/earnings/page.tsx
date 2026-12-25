import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AstrologerOnly } from '@/components/astrologer/astrologer-only';
import { AccountTitle } from '@/components/site/account-title';
import { Card, Skeleton } from '@/components/ui';
import { EarningsSummary, Payouts } from './views';

export const metadata: Metadata = { title: 'Earnings' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function EarningsPage() {
  return (
    <>
      <AccountTitle title="Earnings" sub="Income from completed sessions, and the payouts sent to you." />
      <AstrologerOnly module="APP_ASTRO_EARNINGS">
        <EarningsSummary />
        <Card className="mt-6 overflow-hidden">
          <h2 className="border-b border-line px-6 py-4 font-display text-lg font-semibold text-ink-900">Payouts</h2>
          <Suspense fallback={<div className="p-6"><Skeleton className="h-24" /></div>}><Payouts /></Suspense>
        </Card>
      </AstrologerOnly>
    </>
  );
}
