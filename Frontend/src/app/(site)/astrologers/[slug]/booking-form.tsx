'use client';

import Link from 'next/link';
import { useActionState, useRef, useState } from 'react';
import { MessageCircle, Phone, Video } from 'lucide-react';
import { bookConsultation, type FormState } from '@/app/actions/customer';
import { Button, cx } from '@/components/ui';
import { Field, FormMessage, inputCls } from '@/components/ui/form';
import { formatMoney } from '@/lib/format';

type Mode = 'chat' | 'audio' | 'video';
interface Props {
  astrologer: { id: string; isOnline: boolean; rates: Record<Mode, number>; availability: Record<Mode, boolean> };
  walletMinor: number;
  profiles: { id: string; name: string; isDefault: boolean }[];
  minScheduleAt: string;
}
const ICON = { chat: MessageCircle, audio: Phone, video: Video };
const LABEL = { chat: 'Chat', audio: 'Call', video: 'Video' };
const DURATIONS = [5, 10, 15, 20, 30, 45, 60];

export function BookingForm({ astrologer: a, walletMinor, profiles, minScheduleAt }: Props) {
  const modes = (['chat', 'audio', 'video'] as const).filter((t) => a.availability[t] && a.rates[t] > 0);
  const [type, setType] = useState<Mode>(modes[0] ?? 'chat');
  const [duration, setDuration] = useState(15);
  const [when, setWhen] = useState<'instant' | 'scheduled'>(a.isOnline ? 'instant' : 'scheduled');
  const key = useRef<string | null>(null);
  const [s, action, pending] = useActionState<FormState, FormData>((p, fd) => {
    key.current ??= crypto.randomUUID(); // one key per booking attempt, reused on retry
    fd.set('idempotencyKey', key.current);
    return bookConsultation(p, fd);
  }, {});
  const total = a.rates[type] * duration;
  const short = total > walletMinor;

  if (!modes.length) return <p className="text-sm text-ink-600">This astrologer is not taking bookings right now.</p>;

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="astrologerId" value={a.id} />
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="mode" value={when} />

      <fieldset>
        <legend className="text-sm font-medium text-ink-900">Mode</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {modes.map((m) => {
            const I = ICON[m];
            return (
              <button key={m} type="button" onClick={() => setType(m)} aria-pressed={type === m}
                className={cx('flex flex-col items-center gap-1 rounded-2xl border py-3 text-sm font-semibold', type === m ? 'border-ink-900 bg-primary-100 text-ink-900' : 'border-line text-ink-800 hover:bg-fundo')}>
                <I size={18} aria-hidden /> {LABEL[m]}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-ink-900">When</legend>
        <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-full bg-fundo p-1">
          {(['instant', 'scheduled'] as const).map((w) => (
            <button key={w} type="button" disabled={w === 'instant' && !a.isOnline} onClick={() => setWhen(w)} aria-pressed={when === w}
              className={cx('h-9 rounded-full text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40', when === w ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-600')}>
              {w === 'instant' ? 'Start now' : 'Schedule'}
            </button>
          ))}
        </div>
        {!a.isOnline && <p className="mt-1.5 text-xs text-ink-600">Offline right now, so you can schedule a time.</p>}
      </fieldset>

      {when === 'scheduled' && (
        <Field id="scheduledAt" label="Date and time (IST)" error={s.fieldErrors?.scheduledAt}>
          <input id="scheduledAt" name="scheduledAt" type="datetime-local" min={minScheduleAt} className={inputCls} />
        </Field>
      )}

      <Field id="durationMinutes" label="Duration">
        <select id="durationMinutes" name="durationMinutes" value={duration} onChange={(e) => setDuration(Number(e.target.value))} className={inputCls}>
          {DURATIONS.map((d) => <option key={d} value={d}>{d} minutes</option>)}
        </select>
      </Field>

      {profiles.length > 0 ? (
        <Field id="birthProfileId" label="Birth profile to share">
          <select id="birthProfileId" name="birthProfileId" defaultValue={profiles.find((p) => p.isDefault)?.id ?? ''} className={inputCls}>
            <option value="">Don&apos;t share</option>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
      ) : (
        <p className="text-xs text-ink-600"><Link href="/account/profiles/new" className="font-semibold text-ink-900 underline">Add a birth profile</Link> so the astrologer can read your chart.</p>
      )}

      <Field id="notes" label="Your question (optional)">
        <textarea id="notes" name="notes" rows={3} maxLength={1000} placeholder="e.g. Career change next year?" className={inputCls} />
      </Field>

      <div className="rounded-2xl bg-fundo p-4 text-sm">
        <div className="flex justify-between text-ink-600"><span>{formatMoney(a.rates[type])} × {duration} min</span><span className="font-ui font-semibold text-ink-900 tabular">{formatMoney(total)}</span></div>
        <div className="mt-1.5 flex justify-between text-ink-600"><span>Wallet balance</span><span className={cx('font-ui font-semibold tabular', short ? 'text-danger' : 'text-ink-900')}>{formatMoney(walletMinor)}</span></div>
      </div>

      <FormMessage error={s.error} />
      {short ? (
        <Link href="/account/wallet" className="flex h-11 w-full items-center justify-center rounded-full bg-ink-900 text-sm font-semibold text-white hover:bg-ink-800">
          Recharge {formatMoney(total - walletMinor)} more
        </Link>
      ) : (
        <Button type="submit" disabled={pending} className="w-full">{pending ? 'Booking…' : `Pay ${formatMoney(total)} and book`}</Button>
      )}
      <p className="text-center text-xs text-ink-600">Cancel before it starts for a full refund to your wallet.</p>
    </form>
  );
}
