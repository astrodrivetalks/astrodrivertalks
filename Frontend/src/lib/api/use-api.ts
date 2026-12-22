'use client';

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { apiFetch, getDataVersion, subscribeData, toApiError } from './browser';
import type { ApiError } from './errors';

export interface ApiQuery<T> { data: T | undefined; error: ApiError | undefined; loading: boolean; reload: () => void }

/**
 * Fetches `path` from the API in the browser (null = skip). Refetches when the path changes, when
 * reload() is called, or after any mutation calls invalidate(); data stays on screen while refetching.
 */
export function useApi<T>(path: string | null): ApiQuery<T> {
  const version = useSyncExternalStore(subscribeData, getDataVersion, () => 0);
  const [tick, setTick] = useState(0);
  const key = path ? `${path}#${version}#${tick}` : null;
  const [state, setState] = useState<{ key: string | null; path: string | null; data?: T; error?: ApiError }>({ key: null, path: null });

  useEffect(() => {
    if (!path || !key) return;
    let alive = true;
    apiFetch<T>(path).then(
      (data) => { if (alive) setState({ key, path, data }); },
      (err) => { if (alive) setState((s) => ({ key, path, data: s.path === path ? s.data : undefined, error: toApiError(err) })); },
    );
    return () => { alive = false; };
  }, [key, path]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const samePath = state.path === path;
  return { data: samePath ? state.data : undefined, error: state.key === key ? state.error : undefined, loading: state.key !== key, reload };
}
