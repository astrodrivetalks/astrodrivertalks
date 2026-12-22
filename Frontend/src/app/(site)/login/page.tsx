import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/site/auth-shell';
import { LoginForm } from './login-form';

export const metadata: Metadata = { title: 'Sign in' };

async function Form({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <LoginForm next={next} />;
}

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your wallet, bookings and birth charts.">
      <Suspense fallback={<LoginForm />}>
        <Form searchParams={searchParams as Promise<{ next?: string }>} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-ink-600">
        New here? <Link href="/register" className="font-semibold text-ink-900 underline underline-offset-4">Create an account</Link>
      </p>
    </AuthShell>
  );
}
