'use client';

import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import type { ApiQuery } from '@/lib/api/use-api';
import { Alert, Button, Card, EmptyState } from '@/components/ui';

/** Renders a useApi() result: the skeleton while loading, an error with Retry, or the data. */
export function QueryView<T>({ q, skeleton, notFound, children }: {
  q: ApiQuery<T>; skeleton: ReactNode; notFound?: ReactNode; children: (data: T) => ReactNode;
}) {
  if (q.data !== undefined) return <>{children(q.data)}</>;
  if (q.error) {
    if (q.error.status === 404 && notFound) return <>{notFound}</>;
    if (q.error.status === 401) return <>{skeleton}</>; // the session guard is redirecting to /login
    return (
      <Alert tone="danger" action={<Button size="sm" variant="outline" onClick={q.reload}><RefreshCw size={14} aria-hidden /> Retry</Button>}>
        {q.error.message}
      </Alert>
    );
  }
  return <>{skeleton}</>;
}

export const NotFoundCard = ({ title = 'Not found', description }: { title?: string; description?: string }) => (
  <Card><EmptyState title={title} description={description ?? 'It may have been deleted, or the link is wrong.'} /></Card>
);
