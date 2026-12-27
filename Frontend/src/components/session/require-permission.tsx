'use client';

import type { ReactNode } from 'react';
import { useSession } from './session-provider';
import { can, seesUserType, type Action } from '@/lib/permissions';
import { Card, EmptyState } from '@/components/ui';

const VERB: Record<Action, string> = { SHOW: 'open', READ: 'view', WRITE: 'change', DELETE: 'delete from' };

/** Shown in place of a page the role can't use, e.g. when its address is opened directly. */
export function NoAccess({ action = 'READ' }: { action?: Action }) {
  return (
    <Card>
      <EmptyState title="You don’t have access" description={`Your role can’t ${VERB[action]} this section. Ask an administrator if you need it.`} />
    </Card>
  );
}

/** Renders its children only when the signed-in user has the permission. The API makes the same check on every request. */
export function RequirePermission({ module, action = 'READ', userType, fallback, children }: { module: string; action?: Action; /** For a page about one account type. */ userType?: string; fallback?: ReactNode; children: ReactNode }) {
  const { user } = useSession();
  if (can(user, module, action) && (!userType || seesUserType(user, userType))) return <>{children}</>;
  return <>{fallback === undefined ? <NoAccess action={action} /> : fallback}</>;
}
