'use client';

import { ErrorView } from '@/components/ui/error-view';

/** Catches errors in layouts below the root, e.g. the admin shell failing to load the user. */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView error={error} retry={retry} />;
}
