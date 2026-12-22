import type { Metadata } from 'next';
import { Overview } from './overview';

export const metadata: Metadata = { title: 'My account' };

// Rendered after the session loads in the browser (see the layout), so skip instant-navigation validation.
export const instant = false;

export default function AccountPage() {
  return <Overview />;
}
