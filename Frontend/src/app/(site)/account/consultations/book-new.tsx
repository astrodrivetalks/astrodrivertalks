'use client';

import { useSession } from '@/components/session/session-provider';
import { ButtonLink } from '@/components/ui';
import { can } from '@/lib/permissions';

/** Astrologers receive bookings; everyone else with Write permission can make one. */
export function BookNew() {
  const { user } = useSession();
  if (user?.userType === 'astrologer' || !can(user, 'APP_CONSULTATIONS', 'WRITE')) return null;
  return <ButtonLink href="/astrologers" size="sm">Book new</ButtonLink>;
}
