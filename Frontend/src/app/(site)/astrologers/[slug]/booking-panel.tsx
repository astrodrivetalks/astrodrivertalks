'use client';

import { useSession } from '@/components/session/session-provider';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { BirthProfile } from '@/lib/account/types';
import type { Paged } from '@/lib/api/errors';
import { useIsOnline } from '@/lib/site/online';
import { can } from '@/lib/permissions';
import { ButtonLink, Skeleton } from '@/components/ui';
import { BookingForm } from './booking-form';

type Mode = 'chat' | 'audio' | 'video';
interface Props {
  slug: string;
  astrologer: { id: string; name: string; isOnline: boolean; isAi?: boolean; rates: Record<Mode, number>; availability: Record<Mode, boolean> };
  minScheduleAt: string;
}

/** The booking card: the public page stays server-rendered; wallet and profiles load from the API in the browser. */
export function BookingPanel({ slug, astrologer: loaded, minScheduleAt }: Props) {
  const astrologer = { ...loaded, isOnline: useIsOnline(loaded.id, loaded.isOnline) };
  const { status, user } = useSession();
  const isCustomer = user?.userType === 'customer';
  const canBook = isCustomer && can(user, 'APP_CONSULTATIONS', 'WRITE');
  const seesWallet = can(user, 'APP_WALLET', 'READ');
  const wallet = useApi<{ totalMinor: number }>(canBook && seesWallet ? '/me/wallet' : null);
  const free = useApi<{ minutes: number }>(canBook && astrologer.isAi ? `/me/free-session?astrologerId=${astrologer.id}` : null);
  const profiles = useApi<Paged<BirthProfile>>(canBook && can(user, 'APP_BIRTH_PROFILES', 'READ') ? '/birth-profiles?limit=50' : null);

  if (status === 'loading' || (free.loading && !free.data)) return <Skeleton className="h-64" />;
  if (!user) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-ink-600">Sign in to book a session. New customers get bonus credit on their first recharge.</p>
        <ButtonLink href={`/login?next=/astrologers/${slug}`} className="w-full">Sign in to book</ButtonLink>
        <ButtonLink href={`/register?next=/astrologers/${slug}`} variant="outline" className="w-full">Create an account</ButtonLink>
      </div>
    );
  }
  if (!isCustomer) return <p className="text-sm text-ink-600">Bookings are available for customer accounts.</p>;
  if (!canBook) return <p className="text-sm text-ink-600">Your account can’t book sessions. Contact support if you think this is wrong.</p>;
  const form = (walletMinor?: number) => (
    <BookingForm
      minScheduleAt={minScheduleAt}
      astrologer={astrologer}
      walletMinor={walletMinor}
      freeMinutes={astrologer.isOnline ? free.data?.minutes : 0}
      userName={user.name}
      people={profiles.data?.items}
      loadingPeople={profiles.loading && !profiles.data}
      canAddPeople={can(user, 'APP_BIRTH_PROFILES', 'WRITE')}
      canDeletePeople={can(user, 'APP_BIRTH_PROFILES', 'DELETE')}
    />
  );
  if (!seesWallet) return form();
  return <QueryView q={wallet} skeleton={<Skeleton className="h-64" />}>{(w) => form(w.totalMinor)}</QueryView>;
}
