import type { Metadata } from 'next';
import { Overview } from './overview';

export const metadata: Metadata = { title: 'My account' };

export default function AccountPage() {
  return <Overview />;
}
