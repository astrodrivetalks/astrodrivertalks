import type { Metadata } from 'next';
import { AstrologerOnly } from '@/components/astrologer/astrologer-only';
import { AccountTitle } from '@/components/site/account-title';
import { MyProfiles } from './views';

export const metadata: Metadata = { title: 'My profile' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function MyProfilePage() {
  return (
    <>
      <AccountTitle title="My profile" sub="What customers see on your public page." />
      <AstrologerOnly module="APP_ASTRO_PROFILE"><MyProfiles /></AstrologerOnly>
    </>
  );
}
