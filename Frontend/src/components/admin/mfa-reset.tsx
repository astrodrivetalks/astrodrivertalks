'use client';

import { useState } from 'react';
import { ShieldOff } from 'lucide-react';
import { apiFetch, invalidate, toApiError } from '@/lib/api/browser';
import { Button, Card } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { formatDate } from '@/lib/format';

/** Super Admin only: removes a lost authenticator so the user can set up a new one. */
export function MfaReset({ userId, enabledAt }: { userId: string; enabledAt: string }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function reset() {
    setBusy(true); setError(undefined);
    try { await apiFetch(`/admin/users/${userId}/mfa/reset`, { method: 'POST' }); invalidate(); }
    catch (e) { setError(toApiError(e).message); setBusy(false); }
  }
  return (
    <Card className="p-6">
      <h2 className="mb-2 text-sm font-semibold text-ink-900">Authenticator app</h2>
      <p className="mb-4 text-sm text-ink-600">On since {formatDate(enabledAt)}. If the phone is lost, reset it: the user is signed out everywhere and sets up a new one at the next sign-in.</p>
      {error && <div className="mb-3"><FormMessage error={error} /></div>}
      {confirm
        ? <div className="flex gap-2"><Button variant="danger" size="sm" onClick={reset} disabled={busy}>Yes, reset</Button><Button variant="ghost" size="sm" onClick={() => setConfirm(false)} disabled={busy}>Cancel</Button></div>
        : <Button variant="danger" size="sm" onClick={() => setConfirm(true)}><ShieldOff size={16} aria-hidden /> Reset authenticator</Button>}
    </Card>
  );
}
