'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { FormikProvider, Form } from 'formik';
import { MessageCircle, Phone, Video } from 'lucide-react';
import { payBooking, readBooking, tickPerson, type Booking, type FormState } from '@/app/actions/customer';
import { PayDialog } from '@/components/site/pay-dialog';
import { Button, Skeleton, cx } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { FieldError, SelectField, TextareaField, TextField } from '@/components/ui/formik-fields';
import { useActionFormik } from '@/lib/forms/formik';
import { bookingSchema } from '@/lib/forms/schemas';
import { AI_MINUTES, formatMoney, priceText } from '@/lib/format';
import type { BirthProfile, CancellationTerms } from '@/lib/account/types';
import { invalidate } from '@/lib/api/browser';
import { useApi } from '@/lib/api/use-api';
import { go } from '@/lib/nav';
import { ShareDetails } from './share-details';

type Mode = 'chat' | 'audio' | 'video';
interface Props {
  astrologer: { id: string; name: string; isOnline: boolean; isAi?: boolean; rates: Record<Mode, number>; availability: Record<Mode, boolean> };
  /** Missing when the role can't see the wallet; the API still checks the balance. */
  walletMinor?: number;
  userName?: string;
  /** Free messages with the AI astrologer, when they are still unused. */
  freeChats?: number;
  /** The customer's saved people. Missing when the role can't see them, or while they load. */
  people?: BirthProfile[];
  loadingPeople: boolean;
  canAddPeople: boolean;
  canDeletePeople: boolean;
  minScheduleAt: string;
}
const ICON = { chat: MessageCircle, audio: Phone, video: Video };
const LABEL = { chat: 'Chat', audio: 'Call', video: 'Video' };
const DURATIONS = [5, 10, 15, 20, 30, 45, 60];
const AI_DURATIONS = [1, 2, 3, 6].map((n) => n * AI_MINUTES);

/** 60 → 1 hour, 90 → 90 minutes */
const span = (min: number) => (min % 1440 === 0 && min ? `${min / 1440} ${min === 1440 ? 'day' : 'days'}` : min % 60 === 0 && min ? `${min / 60} ${min === 60 ? 'hour' : 'hours'}` : `${min} minutes`);
function termsText(t: CancellationTerms, scheduled: boolean) {
  if (t.feeType === 'none') return 'Cancel before it starts for a full refund.';
  const fee = `${t.feeType === 'percent' ? `${t.feeValue}%` : formatMoney(t.feeValue * 100)}${t.taxPercent ? ` + ${t.taxPercent}% ${t.taxType ?? 'tax'} on it` : ''}`;
  const noShow = `Full refund if the astrologer doesn’t come within ${t.noShowMinutes} minutes.`;
  if (!scheduled) return `Cancellation charge before it starts: ${fee}. ${noShow}`;
  return `Free cancellation until ${t.freeMinutes ? `${span(t.freeMinutes)} before the start` : 'the start time'}. After that the charge is ${fee}. ${noShow}`;
}

export function BookingForm({ astrologer: a, walletMinor, userName, freeChats = 0, people, loadingPeople, canAddPeople, canDeletePeople, minScheduleAt }: Props) {
  const modes = (['chat', 'audio', 'video'] as const).filter((t) => a.availability[t] && a.rates[t] > 0);
  const dialog = useRef<HTMLDialogElement>(null);
  const freeKey = useRef<string>(undefined); // the same when it is tried again
  const [booking, setBooking] = useState<Booking>(); // the checked form, waiting to be paid
  const [ticks, setTicks] = useState<Record<string, boolean>>({}); // changed on this page; the saved ones come with the people
  const [editing, setEditing] = useState<string | null>(null);
  const isTicked = (p: BirthProfile) => ticks[p._id] ?? p.shareInBookings ?? p.isDefault;
  const { formik, state } = useActionFormik<{ astrologerId: string; type: Mode; mode: 'instant' | 'scheduled'; scheduledAt: string; durationMinutes: number; notes: string }, FormState>({
    initialValues: {
      astrologerId: a.id, type: modes[0] ?? 'chat', mode: a.isOnline ? 'instant' : 'scheduled', scheduledAt: '', durationMinutes: a.isAi ? AI_MINUTES : 15, notes: '',
    },
    validationSchema: bookingSchema(minScheduleAt),
    action: async (_p, fd) => {
      const r = readBooking(fd);
      if (!('booking' in r)) return r;
      if (freeChats && r.booking.type === 'chat') {
        const paid = await payBooking({ ...r.booking, mode: 'instant', free: true }, 'wallet', (freeKey.current ??= crypto.randomUUID()), () => undefined);
        if (paid.consultationId) go(`/account/consultations/${paid.consultationId}`);
        else invalidate(); // it may have been used in another tab
        return { error: paid.error };
      }
      setBooking(r.booking);
      dialog.current?.showModal();
      return {};
    },
    prepare: (fd) => { people?.filter(isTicked).forEach((p) => fd.append('birthProfileIds', p._id)); },
  });
  const { type, mode: when, durationMinutes: duration } = formik.values;
  const free = type === 'chat' ? freeChats : 0; // calls are always paid
  const terms = useApi<CancellationTerms>(`/me/cancellation-terms?type=${type}&mode=${when}`).data;
  const { setFieldValue } = formik;
  // The astrologer went offline while this form was open: "Start now" isn't possible any more.
  const mustSchedule = when === 'instant' && !a.isOnline;
  useEffect(() => { if (mustSchedule) void setFieldValue('mode', 'scheduled'); }, [mustSchedule, setFieldValue]);
  const count = Math.max(1, people?.filter(isTicked).length ?? 0); // the price is per person; without anyone it is for one
  const total = a.rates[type] * duration * count;

  const paying = booking ? Math.max(1, booking.birthProfileIds.length) : count;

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
                <button key={m} type="button" onClick={() => { void formik.setFieldValue('type', m); if (m === 'chat' && freeChats) void formik.setFieldValue('mode', 'instant'); }} aria-pressed={type === m}
                  className={cx('flex flex-col items-center gap-1 rounded-2xl border py-3 text-sm font-semibold', type === m ? 'border-ink-900 bg-primary-100 text-ink-900' : 'border-line text-ink-800 hover:bg-fundo')}>
                  <I size={18} aria-hidden /> {LABEL[m]}
                </button>
              );
            })}
          </div>
          <FieldError name="type" />
        </fieldset>

        {!free && <fieldset>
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
        </fieldset>}

        {!free && when === 'scheduled' && <TextField name="scheduledAt" id="scheduledAt" label="Date and time (IST)" type="datetime-local" min={minScheduleAt} />}

        {!free && <SelectField name="durationMinutes" id="durationMinutes" label="Duration" onChange={(e) => formik.setFieldValue('durationMinutes', Number(e.target.value))}>
          {(a.isAi ? AI_DURATIONS : DURATIONS).map((d) => <option key={d} value={d}>{d} minutes</option>)}
        </SelectField>}

        {loadingPeople ? <Skeleton className="h-24" /> : people && (
          <ShareDetails people={people} isTicked={isTicked} editing={editing} onEdit={setEditing} userName={userName} canWrite={canAddPeople} canDelete={canDeletePeople}
            onTick={(p, on) => { setTicks((t) => ({ ...t, [p._id]: on })); if (canAddPeople) void tickPerson(p._id, on); }} />
        )}

        <TextareaField name="notes" id="notes" label="Your question (optional)" rows={3} maxLength={1000} placeholder="e.g. Career change next year?" />

        {free ? (
          <div className="rounded-2xl bg-fundo p-4 text-sm text-ink-800">
            <p className="flex justify-between font-semibold text-ink-900"><span>{free} chats</span><span>Free</span></p>
            <p className="mt-1.5">You can send {free} messages for free, within one hour. Nothing is charged automatically. To go on after that, pay {formatMoney(a.rates[type] * count * AI_MINUTES)} for {AI_MINUTES} minutes.</p>
          </div>
        ) : <div className="rounded-2xl bg-fundo p-4 text-sm">
          <div className="flex justify-between text-ink-600"><span>{priceText(a.rates[type], duration, count, a.isAi)}</span><span className="font-ui font-semibold text-ink-900 tabular">{formatMoney(total)}</span></div>
          {walletMinor !== undefined && <div className="mt-1.5 flex justify-between text-ink-600"><span>Wallet balance</span><span className={"font-ui font-semibold text-ink-900 tabular"}>{formatMoney(walletMinor)}</span></div>}
        </div>}

        <FormMessage error={state.error} />
        <Button type="submit" disabled={formik.isSubmitting || loadingPeople || !!editing} className="w-full">{free ? `Start ${free} free chats` : `Pay ${formatMoney(total)} and book`}</Button>
        {editing && <p className="text-center text-xs font-medium text-ink-900">Save or cancel the customer details above first.</p>}
        {!free && terms && <p className="text-center text-xs text-ink-600">{termsText(terms, when === 'scheduled')} <Link href="/p/refund-policy" className="underline">Refund policy</Link></p>}
      </Form>
      {/* Outside the form, so its Enter key and radio buttons don't submit it. */}
      <PayDialog dialog={dialog} title={`${LABEL[(booking?.type as Mode | undefined) ?? type]} with ${a.name}`} sub={priceText(a.rates[(booking?.type as Mode | undefined) ?? type], booking?.durationMinutes ?? duration, paying, a.isAi)}
        amountMinor={booking ? a.rates[booking.type as Mode] * booking.durationMinutes * paying : total}
        item={JSON.stringify(booking)} onPay={(method, key, hide) => payBooking(booking!, method, key, hide)} onPaid={(id) => go(`/account/consultations/${id}`)} />
    </FormikProvider>
  );
}
