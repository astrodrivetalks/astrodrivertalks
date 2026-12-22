import type { Metadata } from 'next';
import { Dashboard } from './dashboard';

export const metadata: Metadata = { title: 'Dashboard' };

export default function AdminDashboard() {
  return <Dashboard />;
}
