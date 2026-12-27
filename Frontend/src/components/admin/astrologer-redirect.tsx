'use client';

import { useEffect } from 'react';
import { Card, EmptyState, Skeleton } from '@/components/ui';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { CurrentUser } from '@/lib/auth';
import { go } from '@/lib/nav';
import { can, seesUserType } from '@/lib/permissions';

/**
 * Astrologers are added and edited in User Management, with their account. People who can't change accounts there keep
 * the profile form under Astrologers.
 */
export const editsInUserManagement = (user: CurrentUser | null | undefined) => can(user, 'USERS', 'WRITE') && seesUserType(user, 'astrologer') && can(user, 'ASTROLOGERS', 'WRITE');
export const NEW_ASTROLOGER = '/admin/staff/new?type=astrologer';

/** Replaces the address, so Back returns to the list and not to this page. */
export function Redirect({ to }: { to: string }) {
  useEffect(() => { go(to, { replace: true }); }, [to]);
  return <Skeleton className="h-[480px]" />;
}

/** Opens the astrologer's account or, without one, the same form by the id of the profile. */
export function AstrologerRedirect({ id }: { id: string }) {
  const q = useApi<{ userId?: { _id: string } | null }>(`/admin/astrologers/${id}`);
  const notFound = <Card><EmptyState title="Astrologer not found" description="It may have been deleted." /></Card>;
  if (q.error?.status === 400) return notFound;
  return (
    <QueryView q={q} skeleton={<Skeleton className="h-[480px]" />} notFound={notFound}>
      {(a) => <Redirect to={a.userId ? `/admin/staff/${a.userId._id}` : `/admin/staff/${id}?account=none`} />}
    </QueryView>
  );
}
