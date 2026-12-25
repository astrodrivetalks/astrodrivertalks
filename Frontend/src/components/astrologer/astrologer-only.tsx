'use client';

import type { ReactNode } from 'react';
import { NoAccess, RequirePermission } from '@/components/session/require-permission';
import { useSession } from '@/components/session/session-provider';

/** A page of the astrologer area: needs an astrologer account as well as the permission. */
export function AstrologerOnly({ module, children }: { module: string; children: ReactNode }) {
  if (useSession().user?.userType !== 'astrologer') return <NoAccess />;
  return <RequirePermission module={module}>{children}</RequirePermission>;
}
