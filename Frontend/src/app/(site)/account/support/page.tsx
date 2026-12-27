import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AccountTitle } from '@/components/site/account-title';
import { Card, Skeleton } from '@/components/ui';
import { RequirePermission } from '@/components/session/require-permission';
import { Tickets } from './tickets';
import { NewTicketForm } from './support-forms';

export const metadata: Metadata = { title: 'Support' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function SupportPage() {
  return (
    <>
      <AccountTitle title="Support" sub="We usually reply within a few hours." />
      <RequirePermission module="APP_SUPPORT">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Suspense fallback={<div className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-20" /></div>}><Tickets /></Suspense>
        <RequirePermission module="APP_SUPPORT" action="WRITE" fallback={null}><Card className="p-6 xl:self-start">
          <h2 className="mb-4 font-display text-lg font-semibold text-ink-900">New ticket</h2>
          <NewTicketForm />
        </Card></RequirePermission>
      </div>
      </RequirePermission>
    </>
  );
}
