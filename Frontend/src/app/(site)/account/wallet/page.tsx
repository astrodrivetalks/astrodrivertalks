import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountTitle } from '@/components/site/account-title';
import { Card, Skeleton } from '@/components/ui';
import { RequirePermission } from '@/components/session/require-permission';
import { Balance, Ledger } from './views';
import { PaymentCheck } from './payment-check';
import { RechargeForm } from './recharge-form';

export const metadata: Metadata = { title: 'Wallet' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function WalletPage() {
  return (
    <>
      <AccountTitle title="Wallet" sub="Pay for consultations per minute. Refunds come back here." />
      <RequirePermission module="APP_WALLET">
      <RequirePermission module="APP_WALLET" action="WRITE" fallback={null}><PaymentCheck /></RequirePermission>
      <Balance />
      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <RequirePermission module="APP_WALLET" action="WRITE" fallback={null}><Card className="p-6 xl:self-start">
          <h2 className="mb-4 font-display text-lg font-semibold text-ink-900">Add money</h2>
          <RechargeForm />
        </Card></RequirePermission>
        <Card className="overflow-hidden">
          <h2 className="border-b border-line px-6 py-4 font-display text-lg font-semibold text-ink-900">Activity</h2>
          <Suspense fallback={<div className="space-y-3 p-6"><Skeleton className="h-12" /><Skeleton className="h-12" /><Skeleton className="h-12" /></div>}><Ledger /></Suspense>
        </Card>
      </div>
      </RequirePermission>
    </>
  );
}
