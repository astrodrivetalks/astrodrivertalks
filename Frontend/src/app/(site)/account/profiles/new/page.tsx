import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { AccountTitle } from '@/components/site/account-title';
import { BirthProfileForm } from '@/components/site/birth-profile-form';
import { RequirePermission } from '@/components/session/require-permission';
import { Card } from '@/components/ui';

export const metadata: Metadata = { title: 'New birth profile' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function NewProfilePage() {
  return (
    <>
      <Link href="/account/profiles" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-800 hover:text-ink-900"><ChevronLeft size={16} /> Birth profiles</Link>
      <AccountTitle title="New birth profile" sub="The exact time and place of birth give the most accurate chart." />
      <RequirePermission module="APP_BIRTH_PROFILES" action="WRITE"><Card className="p-6"><BirthProfileForm /></Card></RequirePermission>
    </>
  );
}
