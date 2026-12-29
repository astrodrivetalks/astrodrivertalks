'use client';

import type { ComponentProps } from 'react';
import { Avatar, Badge } from '@/components/ui';
import { useIsOnline, useOnlineIds } from '@/lib/site/online';

type Astrologer = { _id: string; isOnline: boolean };

export function LiveAvatar({ a, ...props }: { a: Astrologer } & Omit<ComponentProps<typeof Avatar>, 'online'>) {
  return <Avatar {...props} online={useIsOnline(a._id, a.isOnline)} />;
}

export function OnlineBadge({ a }: { a: Astrologer }) {
  return <span aria-live="polite">{useIsOnline(a._id, a.isOnline) ? <Badge tone="success">Online</Badge> : <Badge>Offline</Badge>}</span>;
}

/** How many of these astrologers are online. */
export function OnlineCount({ items }: { items: Astrologer[] }) {
  const live = useOnlineIds();
  return <>{items.filter((a) => (live ? live.has(a._id) : a.isOnline)).length}</>;
}
