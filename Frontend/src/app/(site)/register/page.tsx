import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { AuthShell } from '@/components/site/auth-shell';
import { SignUpOptions } from './sign-up-options';

export const metadata: Metadata = { title: 'Create account' };

async function Form({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return <SignUpOptions next={next} />;
}

export default function RegisterPage({ searchParams }: PageProps<'/register'>) {
  return (
    <AuthShell title="Create your account" subtitle="Verify your phone or email with a one-time code. You can add birth details later.">
      <Suspense fallback={<SignUpOptions />}>
        <Form searchParams={searchParams as Promise<{ next?: string }>} />
      </Suspense>
      <p className="mt-6 text-center text-sm text-ink-600">
        Already have an account? <Link href="/login" className="font-semibold text-ink-900 underline underline-offset-4">Sign in</Link>
      </p>
    </AuthShell>
  );
}
