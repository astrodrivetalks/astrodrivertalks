import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/site/auth-shell';
import { SignInOptions } from './sign-in-options';

export const metadata: Metadata = { title: 'Sign in' };

async function Form({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <SignInOptions next={next} />;
}

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <AuthShell title="Welcome back" subtitle="Get a one-time code on your phone or email. No password needed.">
      <Suspense fallback={<SignInOptions />}>
        <Form searchParams={searchParams as Promise<{ next?: string }>} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-ink-600">
        New here? <Link href="/register" className="font-semibold text-ink-900 underline underline-offset-4">Create an account</Link>
      </p>
    </AuthShell>
  );
}
