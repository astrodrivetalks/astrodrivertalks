'use client';

import { useSession } from '@/components/session/session-provider';
import { QueryView } from '@/components/session/query-view';
import { useApi } from '@/lib/api/use-api';
import type { BirthProfile } from '@/lib/account/types';
import type { Paged } from '@/lib/api/errors';
import { useIsOnline } from '@/lib/site/online';
import { FREE_CHATS } from '@/lib/format';
import { can } from '@/lib/permissions';
import { ButtonLink, Skeleton } from '@/components/ui';
import { BookingForm } from './booking-form';

type Mode = 'chat' | 'audio' | 'video';
interface Props {
  slug: string;
  astrologer: { id: string; name: string; isOnline: boolean; isAi?: boolean; /** OK with free chats */ freeChat?: boolean; rates: Record<Mode, number>; availability: Record<Mode, boolean> };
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
  const offer = astrologer.freeChat && astrologer.availability.chat && astrologer.rates.chat > 0 ? FREE_CHATS : 0;
  const free = useApi<{ chats: number }>(canBook && offer ? `/me/free-session?astrologerId=${astrologer.id}` : null);
  const profiles = useApi<Paged<BirthProfile>>(canBook && can(user, 'APP_BIRTH_PROFILES', 'READ') ? '/birth-profiles?limit=50' : null);

  if (status === 'loading' || (free.loading && !free.data)) return <Skeleton className="h-64" />;
  if (!user) {
    return (
      <div className="space-y-3">
        {offer ? (
          <div className="rounded-2xl bg-primary-100 p-4 text-sm text-ink-900">
            <p className="text-base font-semibold">New customers: {offer} free chats</p>
            <p className="mt-1">Sign in to start. No payment needed.</p>
          </div>
        ) : <p className="text-sm text-ink-600">Sign in to book a session. New customers get bonus credit on their first recharge.</p>}
        <ButtonLink href={`/login?next=/astrologers/${slug}`} className="w-full">{offer ? `Sign in for ${offer} free chats` : 'Sign in to book'}</ButtonLink>
        <ButtonLink href={`/register?next=/astrologers/${slug}`} variant="outline" className="w-full">Create an account</ButtonLink>
      </div>
    );
  }
  if (!isCustomer) return <p className="text-sm text-ink-600">Bookings are available for customer accounts.</p>;
  if (!canBook) return <p className="text-sm text-ink-600">Your account can’t book sessions. Contact support if you think this is wrong.</p>;
  const form = (walletMinor?: number) => (<>
    {!!offer && free.data?.chats === 0 && <p className="mb-5 rounded-2xl bg-fundo p-4 text-sm text-ink-800">You have already used your free chats. You can go on with a paid session.</p>}
    {!astrologer.isOnline && !!free.data?.chats && <p className="mb-5 rounded-2xl bg-primary-100 p-4 text-sm text-ink-900">You have {free.data.chats} free chats. You can start them here when {astrologer.name} is online.</p>}
    <BookingForm
      minScheduleAt={minScheduleAt}
      astrologer={astrologer}
      walletMinor={walletMinor}
      freeChats={astrologer.isOnline ? free.data?.chats : 0}
      userName={user.name}
      people={profiles.data?.items}
      loadingPeople={profiles.loading && !profiles.data}
      canAddPeople={can(user, 'APP_BIRTH_PROFILES', 'WRITE')}
      canDeletePeople={can(user, 'APP_BIRTH_PROFILES', 'DELETE')}
    />
  </>);
  if (!seesWallet) return form();
  return <QueryView q={wallet} skeleton={<Skeleton className="h-64" />}>{(w) => form(w.totalMinor)}</QueryView>;
}
