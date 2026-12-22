'use client';

import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { apiFetch, clearTokens, getRefreshToken, invalidate, SESSION_EVENT, sessionChanged } from '@/lib/api/browser';
import { homeFor, toCurrentUser, type CurrentUser, type MeResponse, type UserType } from '@/lib/auth';
import { setRouter, go } from '@/lib/nav';

type Status = 'loading' | 'authenticated' | 'unauthenticated';
interface Session { status: Status; user: CurrentUser | null; signOut: () => Promise<void> }

const SessionContext = createContext<Session>({ status: 'loading', user: null, signOut: async () => {} });
export const useSession = () => use(SessionContext);

/** Holds the signed-in user, loaded from GET /auth/me in the browser. Mounted once in the root layout. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<{ status: Status; user: CurrentUser | null; n: number }>({ status: 'loading', user: null, n: 0 });

  useEffect(() => { setRouter(router); return () => setRouter(null); }, [router]);

  useEffect(() => {
    let alive = true;
    apiFetch<MeResponse>('/auth/me').then(
      (me) => { if (alive) setState((s) => ({ ...s, status: 'authenticated', user: toCurrentUser(me) })); },
      () => { if (alive) setState((s) => ({ ...s, status: 'unauthenticated', user: null })); },
    );
    return () => { alive = false; };
  }, [state.n]);

  useEffect(() => {
    const onSession = (e: Event) => {
      const kind = (e as CustomEvent<'changed' | 'expired'>).detail;
      // 'changed' (sign in / out): show loading until /auth/me answers, so guards don't act on the old state.
      setState((s) => (kind === 'expired' ? { ...s, status: 'unauthenticated', user: null } : { status: 'loading', user: null, n: s.n + 1 }));
    };
    window.addEventListener(SESSION_EVENT, onSession);
    return () => window.removeEventListener(SESSION_EVENT, onSession);
  }, []);

  const signOut = useCallback(async () => {
    const refreshToken = getRefreshToken();
    await apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify(refreshToken ? { refreshToken } : {}) }).catch(() => undefined);
    clearTokens();
    sessionChanged();
    invalidate();
    go('/login', { replace: true });
  }, []);

  return <SessionContext value={{ status: state.status, user: state.user, signOut }}>{children}</SessionContext>;
}

/**
 * Client-side gate for signed-in areas: sends signed-out visitors to /login?next=… and other roles to their
 * own home. The API enforces access on every request; this only decides what to render.
 */
export function RequireUser({ allowed, fallback, children }: { allowed?: UserType[]; fallback: ReactNode; children: (user: CurrentUser) => ReactNode }) {
  const { status, user } = useSession();
  const pathname = usePathname();
  const wrongRole = !!user && !!allowed && !allowed.includes(user.userType);

  useEffect(() => {
    if (status === 'unauthenticated') go(`/login?next=${encodeURIComponent(pathname)}`, { replace: true });
    else if (status === 'authenticated' && user && wrongRole) go(homeFor(user.userType), { replace: true });
  }, [status, user, wrongRole, pathname]);

  if (status !== 'authenticated' || !user || wrongRole) return <>{fallback}</>;
  return <>{children(user)}</>;
}
