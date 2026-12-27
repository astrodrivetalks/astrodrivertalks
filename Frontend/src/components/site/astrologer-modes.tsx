'use client';

import { useState } from 'react';
import { MessageCircle, Phone, Video } from 'lucide-react';
import { useSession } from '@/components/session/session-provider';
import { Card, cx } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { apiFetch, invalidate, toApiError } from '@/lib/api/browser';
import { useApi } from '@/lib/api/use-api';
import { formatMoney } from '@/lib/format';
import { can } from '@/lib/permissions';

const MODES = [{ key: 'chat', label: 'Chat', icon: MessageCircle }, { key: 'audio', label: 'Call', icon: Phone }, { key: 'video', label: 'Video', icon: Video }] as const;
type Mode = (typeof MODES)[number]['key'];
interface Profile { _id: string; displayName: string; availability?: Partial<Record<Mode, boolean>>; rates?: Partial<Record<Mode, number>> }

/** Lets a signed-in astrologer choose which kinds of session customers can book. Any combination is allowed. */
export function AstrologerModes() {
  const { user } = useSession();
  const show = user?.userType === 'astrologer' && can(user, 'APP_CONSULTATIONS', 'READ');
  const profiles = useApi<Profile[]>(show ? '/me/astrologer-profiles' : null).data;
  if (!show || !profiles?.length) return null;
  return <>{profiles.map((p) => <ModesCard key={p._id} p={p} named={profiles.length > 1} canWrite={can(user, 'APP_CONSULTATIONS', 'WRITE')} />)}</>;
}

function ModesCard({ p, named, canWrite }: { p: Profile; named: boolean; canWrite: boolean }) {
  const [saving, setSaving] = useState<Mode | null>(null);
  const [error, setError] = useState<string>();

  async function toggle(m: Mode) {
    setSaving(m); setError(undefined);
    try { await apiFetch(`/me/astrologer-profiles/${p._id}`, { method: 'PATCH', body: JSON.stringify({ availability: { [m]: !p.availability?.[m] } }) }); invalidate(); }
    catch (e) { setError(toApiError(e).message); }
    setSaving(null);
  }

  return (
    <Card className="mb-6 p-5">
      <h2 className="font-semibold text-ink-900">Consultation modes{named && ` · ${p.displayName}`}</h2>
      <p className="mt-1 text-sm text-ink-600">Choose one or more. Customers can only book the modes you turn on. Existing bookings don’t change.</p>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3" role="group" aria-label="Consultation modes">
        {MODES.map(({ key, label, icon: Icon }) => {
          const on = !!p.availability?.[key];
          const rate = p.rates?.[key] ?? 0;
          return (
            <label key={key} className={cx('flex items-center gap-3 rounded-2xl border p-4 text-sm', on ? 'border-ink-900 bg-primary-100' : 'border-line', canWrite ? 'cursor-pointer' : 'opacity-70')}>
              <input type="checkbox" checked={on} onChange={() => toggle(key)} disabled={!canWrite || saving !== null} className="h-4 w-4 accent-ink-900" />
              <Icon size={18} aria-hidden />
              <span><span className="block font-semibold text-ink-900">{label}</span><span className="block text-xs text-ink-600">{rate > 0 ? `${formatMoney(rate)} / min` : 'No rate set, so it can’t be booked'}</span></span>
            </label>
          );
        })}
      </div>
      {error && <div className="mt-3"><FormMessage error={error} /></div>}
    </Card>
  );
}
