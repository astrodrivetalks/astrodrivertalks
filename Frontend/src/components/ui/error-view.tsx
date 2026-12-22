'use client';

import { useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button, ButtonLink } from '@/components/ui';

/** Shared fallback for error.tsx boundaries. Server error details are hidden in production. */
export function ErrorView({ error, retry, homeHref = '/' }: { error: unknown; retry: () => void; homeHref?: string }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const unreachable = error instanceof Error && /server is having trouble|could not reach/i.test(error.message);
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col items-center px-5 py-24 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-100 text-2xl text-ink-900" aria-hidden>✦</span>
      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-ink-900">
        {unreachable ? 'We can’t reach our servers' : 'Something went wrong'}
      </h1>
      <p className="mt-2 text-ink-600">
        {unreachable ? 'This is usually brief. Please try again in a moment.' : 'An unexpected error stopped this page from loading.'}
      </p>
      <div className="mt-8 flex gap-3">
        <Button onClick={() => retry()}><RefreshCw size={16} aria-hidden /> Try again</Button>
        <ButtonLink href={homeHref} variant="outline">Go home</ButtonLink>
      </div>
    </div>
  );
}
