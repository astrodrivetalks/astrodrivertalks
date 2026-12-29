'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { FormikProvider, Form } from 'formik';
import { MessageCircle, Phone, Video } from 'lucide-react';
import { bookConsultation, type FormState } from '@/app/actions/customer';
import { Button, cx } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { FieldError, SelectField, TextareaField, TextField } from '@/components/ui/formik-fields';
import { useActionFormik } from '@/lib/forms/formik';
import { bookingSchema } from '@/lib/forms/schemas';
import { formatMoney } from '@/lib/format';

type Mode = 'chat' | 'audio' | 'video';
interface Props {
  astrologer: { id: string; isOnline: boolean; rates: Record<Mode, number>; availability: Record<Mode, boolean> };
  /** Missing when the role can't see the wallet; the API still checks the balance. */
  walletMinor?: number;
  canAddProfile: boolean;
  profiles: { id: string; name: string; isDefault: boolean }[];
  minScheduleAt: string;
}
const ICON = { chat: MessageCircle, audio: Phone, video: Video };
const LABEL = { chat: 'Chat', audio: 'Call', video: 'Video' };
const DURATIONS = [5, 10, 15, 20, 30, 45, 60];

export function BookingForm({ astrologer: a, walletMinor, canAddProfile, profiles, minScheduleAt }: Props) {
  const modes = (['chat', 'audio', 'video'] as const).filter((t) => a.availability[t] && a.rates[t] > 0);
  const key = useRef<string | null>(null);
  const { formik, state } = useActionFormik<{ astrologerId: string; type: Mode; mode: 'instant' | 'scheduled'; scheduledAt: string; durationMinutes: number; birthProfileId: string; notes: string }, FormState>({
    initialValues: {
      astrologerId: a.id, type: modes[0] ?? 'chat', mode: a.isOnline ? 'instant' : 'scheduled', scheduledAt: '', durationMinutes: 15,
      birthProfileId: profiles.find((p) => p.isDefault)?.id ?? '', notes: '',
    },
    validationSchema: bookingSchema(minScheduleAt),
    action: bookConsultation,
    prepare: (fd) => { key.current ??= crypto.randomUUID(); fd.set('idempotencyKey', key.current); }, // one key per booking attempt, reused on retry
  });
  const { type, mode: when, durationMinutes: duration } = formik.values;
  const { setFieldValue } = formik;
  // The astrologer went offline while this form was open: "Start now" isn't possible any more.
  const mustSchedule = when === 'instant' && !a.isOnline;
  useEffect(() => { if (mustSchedule) void setFieldValue('mode', 'scheduled'); }, [mustSchedule, setFieldValue]);
  const total = a.rates[type] * duration;
  const missing = walletMinor === undefined ? 0 : Math.max(0, total - walletMinor);
  const short = missing > 0;

  if (!modes.length) return <p className="text-sm text-ink-600">This astrologer is not taking bookings right now.</p>;

  return (
    <FormikProvider value={formik}>
      <Form className="space-y-5" noValidate>
        <fieldset>
          <legend className="text-sm font-medium text-ink-900">Mode</legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {modes.map((m) => {
              const I = ICON[m];
              return (
                <button key={m} type="button" onClick={() => formik.setFieldValue('type', m)} aria-pressed={type === m}
                  className={cx('flex flex-col items-center gap-1 rounded-2xl border py-3 text-sm font-semibold', type === m ? 'border-ink-900 bg-primary-100 text-ink-900' : 'border-line text-ink-800 hover:bg-fundo')}>
                  <I size={18} aria-hidden /> {LABEL[m]}
                </button>
              );
            })}
          </div>
          <FieldError name="type" />
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium text-ink-900">When</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-full bg-fundo p-1">
            {(['instant', 'scheduled'] as const).map((w) => (
              <button key={w} type="button" disabled={w === 'instant' && !a.isOnline} onClick={() => formik.setFieldValue('mode', w)} aria-pressed={when === w}
                className={cx('h-9 rounded-full text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40', when === w ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-600')}>
                {w === 'instant' ? 'Start now' : 'Schedule'}
              </button>
            ))}
          </div>
          {!a.isOnline && <p className="mt-1.5 text-xs text-ink-600">Offline right now, so you can schedule a time.</p>}
        </fieldset>

        {when === 'scheduled' && <TextField name="scheduledAt" id="scheduledAt" label="Date and time (IST)" type="datetime-local" min={minScheduleAt} />}

        <SelectField name="durationMinutes" id="durationMinutes" label="Duration" onChange={(e) => formik.setFieldValue('durationMinutes', Number(e.target.value))}>
          {DURATIONS.map((d) => <option key={d} value={d}>{d} minutes</option>)}
        </SelectField>

        {profiles.length > 0 ? (
          <SelectField name="birthProfileId" id="birthProfileId" label="Birth profile to share">
            <option value="">Don&apos;t share</option>
            {profiles.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectField>
        ) : canAddProfile && (
          <p className="text-xs text-ink-600"><Link href="/account/profiles/new" className="font-semibold text-ink-900 underline">Add a birth profile</Link> so the astrologer can read your chart.</p>
        )}

        <TextareaField name="notes" id="notes" label="Your question (optional)" rows={3} maxLength={1000} placeholder="e.g. Career change next year?" />

        <div className="rounded-2xl bg-fundo p-4 text-sm">
          <div className="flex justify-between text-ink-600"><span>{formatMoney(a.rates[type])} × {duration} min</span><span className="font-ui font-semibold text-ink-900 tabular">{formatMoney(total)}</span></div>
          {walletMinor !== undefined && <div className="mt-1.5 flex justify-between text-ink-600"><span>Wallet balance</span><span className={cx('font-ui font-semibold tabular', short ? 'text-danger' : 'text-ink-900')}>{formatMoney(walletMinor)}</span></div>}
        </div>

        <FormMessage error={state.error} />
        {short ? (
          <Link href="/account/wallet" className="flex h-11 w-full items-center justify-center rounded-full bg-ink-900 text-sm font-semibold text-white hover:bg-ink-800">
            Recharge {formatMoney(missing)} more
          </Link>
        ) : (
          <Button type="submit" disabled={formik.isSubmitting} className="w-full">{formik.isSubmitting ? 'Booking…' : `Pay ${formatMoney(total)} and book`}</Button>
        )}
        <p className="text-center text-xs text-ink-600">Cancel before it starts for a full refund to your wallet.</p>
      </Form>
    </FormikProvider>
  );
}
