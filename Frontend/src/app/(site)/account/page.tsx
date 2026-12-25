import type { Metadata } from 'next';
import { AccountHome } from './account-home';

export const metadata: Metadata = { title: 'My account' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function AccountPage() {
  return <AccountHome />;
}
