import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Plus } from 'lucide-react';
import { AccountTitle } from '@/components/site/account-title';
import { ButtonLink, Skeleton } from '@/components/ui';
import { List } from './list';

export const metadata: Metadata = { title: 'Birth profiles' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function ProfilesPage() {
  return (
    <>
      <AccountTitle title="Birth profiles" sub="Kept private. Shared with an astrologer only when you choose." action={<ButtonLink href="/account/profiles/new" size="sm"><Plus size={16} aria-hidden /> Add profile</ButtonLink>} />
      <Suspense fallback={<div className="grid gap-4 md:grid-cols-2"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>}><List /></Suspense>
    </>
  );
}
