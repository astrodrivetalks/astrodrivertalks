import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AdminShell, AdminShellSkeleton } from '@/components/admin/admin-shell';

export const metadata: Metadata = { title: { default: 'Admin', template: '%s · Admin · Astro Drive Talks' } };

export default function AdminLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <Suspense fallback={<AdminShellSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
