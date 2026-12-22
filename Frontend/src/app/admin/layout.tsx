import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminShell, AdminShellSkeleton } from '@/components/admin/admin-shell';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s · Admin · Astro Drive Talks' } };

// Signed-in area: content renders only after the browser has loaded the session from the API,
// so it can't be validated for instant navigation.
export const instant = false;

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
