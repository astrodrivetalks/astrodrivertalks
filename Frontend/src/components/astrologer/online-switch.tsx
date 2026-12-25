'use client';

import { useState } from 'react';
import { useSession } from '@/components/session/session-provider';
import { cx } from '@/components/ui';
import { apiFetch, invalidate, toApiError } from '@/lib/api/browser';
import type { AstrologerProfile } from '@/lib/account/types';
import { can } from '@/lib/permissions';

/** Online / offline. Customers can start a session right away only while the astrologer is online. */
export function OnlineSwitch({ p }: { p: AstrologerProfile }) {
  const { user } = useSession();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();
  const locked = !can(user, 'APP_ASTRO_PROFILE', 'WRITE') || (p.status !== 'approved' && !p.isOnline);

  async function toggle() {
    setSaving(true); setError(undefined);
    try { await apiFetch(`/me/astrologer/profiles/${p._id}`, { method: 'PATCH', body: JSON.stringify({ isOnline: !p.isOnline }) }); invalidate(); }
    catch (e) { setError(toApiError(e).message); }
    setSaving(false);
  }

  return (
    <div>
      <button type="button" role="switch" aria-checked={p.isOnline} aria-label="Online for new sessions" onClick={toggle} disabled={locked || saving}
        className="flex items-center gap-3 rounded-full focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60">
        <span className={cx('relative h-7 w-12 rounded-full transition-colors', p.isOnline ? 'bg-success' : 'bg-ink-400')}>
          <span className={cx('absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform', p.isOnline && 'translate-x-5')} />
        </span>
        <span className="font-ui text-lg font-semibold">{p.isOnline ? 'You’re online' : 'You’re offline'}</span>
      </button>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
