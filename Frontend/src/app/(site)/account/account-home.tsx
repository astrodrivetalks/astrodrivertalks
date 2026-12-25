'use client';

import { useSession } from '@/components/session/session-provider';
import { AstrologerOverview } from './astrologer-overview';
import { Overview } from './overview';

export function AccountHome() {
  return useSession().user?.userType === 'astrologer' ? <AstrologerOverview /> : <Overview />;
}
