'use client';

// Customer form handlers. They run in the browser and call the API directly (visible in DevTools → Network).
import { ApiError } from '@/lib/api/errors';
import { apiFetch, invalidate } from '@/lib/api/browser';
import { CITIES } from '@/lib/account/cities';
import type { BirthProfile } from '@/lib/account/types';
import { go } from '@/lib/nav';
import { payDirect, type PayMethod, type PayResult } from '@/lib/payments/pay-session';
import { goToStripe, payWithRazorpay, type Checkout } from '@/lib/payments/checkout';

const randomUUID = () => crypto.randomUUID();
const redirect = (url: string) => { invalidate(); go(url); };

export type FormState = { error?: string; ok?: string; fieldErrors?: Record<string, string> };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const fail = (err: unknown): FormState => {
  if (err instanceof ApiError) {
    const fieldErrors = Object.fromEntries(Object.entries(err.details ?? {}).map(([k, v]) => [k, v[0]]));
    return { error: err.message === 'Invalid request body' ? 'Please check the highlighted fields.' : err.message, fieldErrors };
  }
  return { error: err instanceof Error ? err.message : 'Something went wrong. Please try again.' };
};
const rupeesToMinor = (v: string) => Math.round(Number(v) * 100);

// ---- Wallet -------------------------------------------------------------
export async function recharge(_p: FormState, fd: FormData): Promise<FormState> {
  const amountMinor = rupeesToMinor(str(fd, 'amount'));
  const promoCode = str(fd, 'promoCode') || undefined;
  if (!Number.isFinite(amountMinor) || amountMinor < 100) return { fieldErrors: { amount: 'Enter an amount of at least ₹1.' } };
  try {
    const r = await apiFetch<{ bonusMinor: number; checkout?: Checkout }>('/me/wallet/recharge', {
      method: 'POST', body: JSON.stringify({ amountMinor, promoCode, provider: str(fd, 'provider') || undefined, idempotencyKey: str(fd, 'idempotencyKey') || randomUUID() }),
    });
    if (r.checkout?.provider === 'stripe') { goToStripe(r.checkout.url); return { ok: 'Opening the payment page…' }; }
    if (r.checkout) {
      const paid = await payWithRazorpay(r.checkout);
      if (!paid) return { error: 'The payment was not completed. No money was added.' };
      try { await apiFetch('/me/wallet/recharge/confirm', { method: 'POST', body: JSON.stringify(paid) }); }
      catch { return { error: 'We could not confirm your payment yet. If money was taken, press Add again: you will not be charged twice.' }; }
    }
    invalidate();
    const amt = (amountMinor / 100).toLocaleString('en-IN');
    return { ok: r.bonusMinor > 0 ? `₹${amt} added, plus ₹${(r.bonusMinor / 100).toLocaleString('en-IN')} bonus.` : `₹${amt} added to your wallet.` };
  } catch (e) { return fail(e); }
}

export async function checkPromo(code: string, amountRupees: number): Promise<{ bonusMinor?: number; error?: string }> {
  if (!code) return {};
  try {
    return await apiFetch<{ bonusMinor: number }>('/me/wallet/promo-check', { method: 'POST', body: JSON.stringify({ code, amountMinor: Math.round(amountRupees * 100) }) });
  } catch (e) {
    return { error: e instanceof ApiError ? e.message : 'Could not check this code.' };
  }
}

// ---- Consultations ------------------------------------------------------
export type Booking = { type: string; durationMinutes: number; birthProfileIds: string[] } & Record<string, unknown>;
/** The booking form's values as the API wants them, or what is still missing. */
export function readBooking(fd: FormData): { booking: Booking } | FormState {
  const mode = str(fd, 'mode');
  const scheduledLocal = str(fd, 'scheduledAt');
  if (mode === 'scheduled' && !scheduledLocal) return { fieldErrors: { scheduledAt: 'Choose a date and time.' } };
  return { booking: {
    astrologerId: str(fd, 'astrologerId'),
    type: str(fd, 'type'),
    mode,
    durationMinutes: Number(str(fd, 'durationMinutes')),
    ...(mode === 'scheduled' ? { scheduledAt: new Date(`${scheduledLocal}:00+05:30`).toISOString() } : {}),
    birthProfileIds: fd.getAll('birthProfileIds').map(String),
    ...(str(fd, 'notes') ? { notes: str(fd, 'notes') } : {}),
  } };
}

export async function payBooking(booking: Booking, method: PayMethod, idempotencyKey: string, onWindow: () => void): Promise<PayResult> {
  if (method !== 'wallet') return payDirect('/me/consultations/pay', { ...booking, idempotencyKey, ...(method === 'direct' ? {} : { provider: method }) }, onWindow);
  try {
    const c = await apiFetch<{ _id: string }>('/me/consultations', { method: 'POST', body: JSON.stringify({ ...booking, idempotencyKey }) });
    invalidate();
    return { consultationId: c._id };
  } catch (e) { return { error: fail(e).error }; }
}

export async function cancelConsultation(id: string, expectedRefundMinor: number | undefined, _p: FormState, fd: FormData): Promise<FormState> {
  try {
    await apiFetch(`/me/consultations/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: str(fd, 'reason') || undefined, to: str(fd, 'to') || undefined, expectedRefundMinor }) });
  } catch (e) {
    if (e instanceof ApiError && e.code === 'REFUND_CHANGED') invalidate(); // shows the new amount
    return fail(e);
  }
  invalidate();
  return { ok: 'Cancelled.' };
}

export async function reviewConsultation(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const rating = Number(str(fd, 'rating'));
  if (!(rating >= 1 && rating <= 5)) return { fieldErrors: { rating: 'Choose a rating.' } };
  try {
    await apiFetch(`/me/consultations/${id}/review`, { method: 'POST', body: JSON.stringify({ rating, comment: str(fd, 'comment') || undefined }) });
  } catch (e) { return fail(e); }
  invalidate();
  return { ok: 'Thanks for your review.' };
}

// ---- Birth profiles -----------------------------------------------------
export async function saveBirthProfile(id: string | null, _p: FormState, fd: FormData): Promise<FormState> {
  const accuracy = str(fd, 'timeAccuracy') || 'known';
  const body = {
    profileName: str(fd, 'profileName'),
    relationship: str(fd, 'relationship') || 'self',
    birthDetails: {
      dateOfBirth: str(fd, 'dateOfBirth'),
      ...(accuracy !== 'unknown' && str(fd, 'localTime') ? { localTime: str(fd, 'localTime') } : {}),
      timeZone: str(fd, 'timeZone') || 'Asia/Kolkata',
      timeAccuracy: accuracy,
      gender: str(fd, 'gender') || 'undisclosed',
    },
    birthPlace: {
      countryCode: str(fd, 'countryCode') || 'IN',
      ...(str(fd, 'state') ? { state: str(fd, 'state') } : {}),
      city: str(fd, 'city'),
      latitude: Number(str(fd, 'latitude')),
      longitude: Number(str(fd, 'longitude')),
    },
    preferences: { astrologySystem: str(fd, 'astrologySystem') || 'vedic', chartStyle: str(fd, 'chartStyle') || 'south_indian', language: str(fd, 'language') || 'ta' },
    isDefault: fd.get('isDefault') === 'on',
  };
  const fe: Record<string, string> = {};
  if (!body.profileName) fe.profileName = 'Give this profile a name.';
  if (!body.birthDetails.dateOfBirth) fe['birthDetails.dateOfBirth'] = 'Enter the date of birth.';
  if (accuracy !== 'unknown' && !str(fd, 'localTime')) fe['birthDetails.localTime'] = 'Enter the birth time, or mark it as unknown.';
  if (!body.birthPlace.city) fe['birthPlace.city'] = 'Enter the place of birth.';
  if (!str(fd, 'latitude') || !str(fd, 'longitude') || !Number.isFinite(body.birthPlace.latitude) || !Number.isFinite(body.birthPlace.longitude)) fe['birthPlace.latitude'] = 'Pick a city from the list, or enter latitude and longitude.';
  if (Object.keys(fe).length) return { fieldErrors: fe };
  try {
    await apiFetch(id ? `/birth-profiles/${id}` : '/birth-profiles', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
  } catch (e) { return fail(e); }
  invalidate();
  redirect('/account/profiles?saved=1');
  return {};
}

export async function deleteBirthProfile(id: string) {
  await apiFetch(`/birth-profiles/${id}`, { method: 'DELETE' });
  invalidate();
  redirect('/account/profiles?deleted=1');
}

/** One person of the booking form's list. Saved as a birth profile, so the list belongs to the account. */
export async function savePerson(old: BirthProfile | null, _p: FormState, fd: FormData): Promise<FormState> {
  const time = str(fd, 'localTime');
  const place = str(fd, 'city');
  const samePlace = !!old && old.birthPlace.city === place;
  const known = CITIES.find((c) => c.city.toLowerCase() === place.toLowerCase());
  const timeZone = samePlace ? old.birthDetails.timeZone : known?.tz;
  const body = {
    profileName: str(fd, 'profileName'), relationship: str(fd, 'relationship'),
    birthDetails: {
      dateOfBirth: str(fd, 'dateOfBirth'), gender: old?.birthDetails.gender ?? 'undisclosed', ...(timeZone ? { timeZone } : {}),
      ...(time ? { localTime: time, timeAccuracy: old?.birthDetails.timeAccuracy === 'approximate' ? 'approximate' : 'known' } : { timeAccuracy: 'unknown' }),
    },
    // For a place that isn't in the list only its name is saved: a guessed country or time zone would give a wrong chart.
    birthPlace: samePlace ? old.birthPlace : known ? { city: known.city, ...(known.state ? { state: known.state } : {}), countryCode: known.country, latitude: known.lat, longitude: known.lng } : { city: place },
    ...(old ? {} : { shareInBookings: true }),
  };
  try {
    await apiFetch(old ? `/birth-profiles/${old._id}` : '/birth-profiles', { method: old ? 'PATCH' : 'POST', body: JSON.stringify(body) });
  } catch (e) { return fail(e); }
  invalidate();
  return { ok: 'Saved.' };
}

/** Remembers the tick for the next visit. This booking uses the tick on the page, so a failure needs no message. */
export const tickPerson = (id: string, shareInBookings: boolean) =>
  apiFetch(`/birth-profiles/${id}`, { method: 'PATCH', body: JSON.stringify({ shareInBookings }) }).catch(() => undefined);

export async function removePerson(id: string): Promise<FormState> {
  try { await apiFetch(`/birth-profiles/${id}`, { method: 'DELETE' }); } catch (e) { return fail(e); }
  invalidate();
  return { ok: 'Deleted.' };
}

// ---- Support ------------------------------------------------------------
export async function createTicket(_p: FormState, fd: FormData): Promise<FormState> {
  const body = { subject: str(fd, 'subject'), body: str(fd, 'body'), category: str(fd, 'category') || undefined, consultationId: str(fd, 'consultationId') || undefined };
  const fe: Record<string, string> = {};
  if (body.subject.length < 3) fe.subject = 'Add a short subject.';
  if (body.body.length < 5) fe.body = 'Tell us a little more.';
  if (Object.keys(fe).length) return { fieldErrors: fe };
  let code: string;
  try {
    code = (await apiFetch<{ code: string }>('/me/tickets', { method: 'POST', body: JSON.stringify(body) })).code;
  } catch (e) { return fail(e); }
  invalidate();
  redirect(`/account/support?created=${code}`);
  return {};
}

export async function replyTicket(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const body = str(fd, 'body');
  if (!body) return { fieldErrors: { body: 'Write a message.' } };
  try {
    await apiFetch(`/me/tickets/${id}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
  } catch (e) { return fail(e); }
  invalidate();
  return { ok: 'Message sent.' };
}

// ---- Astrologer's own profile --------------------------------------------
export async function saveMyProfile(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const years = str(fd, 'experienceYears');
  try {
    await apiFetch(`/me/astrologer/profiles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        headline: str(fd, 'headline'), bio: str(fd, 'bio'), city: str(fd, 'city'), gender: str(fd, 'gender'), ...(years ? { experienceYears: Number(years) } : {}),
        languages: fd.getAll('languages').map(String), specializations: fd.getAll('specializations').map(String),
      }),
    });
  } catch (e) { return fail(e); }
  invalidate();
  return { ok: 'Profile saved.' };
}
