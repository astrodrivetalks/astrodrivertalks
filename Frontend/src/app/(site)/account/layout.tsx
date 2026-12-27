import { Suspense } from 'react';
import { Skeleton } from '@/components/ui';
import { AccountGate } from './account-gate';

// Signed-in area: content renders only after the browser has loaded the session from the API,
// so it can't be validated for instant navigation.
export const instant = false;

export default function AccountLayout({ children }: LayoutProps<'/account'>) {
  return (
    <main>
      <Suspense fallback={<div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[240px_1fr]"><Skeleton className="h-72" /><Skeleton className="h-96" /></div>}>
        <AccountGate>{children}</AccountGate>
      </Suspense>
    </main>
  );
}
