'use client';

import { useState } from 'react';
import { browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { firebaseSignIn } from '@/app/actions/auth';
import { firebaseAuth, isFirebaseWebConfigured } from '@/lib/firebase-client';
import { FormMessage } from '@/components/ui/form';

const ERRORS: Record<string, string> = {
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
  'auth/unauthorized-domain': 'Google sign-in isn’t available on this website address yet. Please use another option.',
  'auth/operation-not-allowed': 'Google sign-in isn’t available right now. Please use another option.',
  'auth/network-request-failed': 'Network error. Check your connection.',
};
const CLOSED = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled'];

/**
 * Google sign-in through Firebase. A new Google account becomes a customer; staff also need their
 * authenticator code, and `onUsePassword` is called if they haven't set that up yet.
 */
export function GoogleSignIn({ next = '', onUsePassword }: { next?: string; onUsePassword?: (email: string, message: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  if (!isFirebaseWebConfigured) return null;

  async function start() {
    setBusy(true); setError(undefined);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const cred = await signInWithPopup(firebaseAuth(), provider, browserPopupRedirectResolver);
      const idToken = await cred.user.getIdToken();
      const email = cred.user.email ?? '';
      await signOut(firebaseAuth()); // the backend issues the real session
      const r = await firebaseSignIn(idToken, undefined, next);
      if (r.usePassword && onUsePassword) onUsePassword(email, r.error!);
      else setError(r.error);
    } catch (e) {
      const code = (e as { code?: string })?.code ?? '';
      if (!CLOSED.includes(code)) setError(ERRORS[code] ?? 'Google sign-in didn’t work. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 space-y-3">
      <button type="button" onClick={start} disabled={busy}
        className="flex w-full items-center justify-center gap-3 rounded-full border border-line bg-surface py-2.5 text-sm font-semibold text-ink-900 hover:bg-fundo disabled:cursor-not-allowed disabled:opacity-50">
        <GoogleLogo /> {busy ? 'Waiting for Google…' : 'Continue with Google'}
      </button>
      <FormMessage error={error} />
    </div>
  );
}

const GoogleLogo = () => (
  <svg viewBox="0 0 48 48" width="18" height="18" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
