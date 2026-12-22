'use server';

import { randomUUID } from 'node:crypto';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { ApiError } from '@/lib/api/client';
import { authedApi } from '@/lib/api/authed';

export type FormState = { error?: string; ok?: string; fieldErrors?: Record<string, string> };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
const fail = (err: unknown): FormState => {
  if (err instanceof ApiError) {
    const fieldErrors = Object.fromEntries(Object.entries(err.details ?? {}).map(([k, v]) => [k, v[0]]));
    return { error: err.message === 'Invalid request body' ? 'Please check the highlighted fields.' : err.message, fieldErrors };
  }
  throw err; // redirects and unexpected errors propagate
};
const rupeesToMinor = (v: string) => Math.round(Number(v) * 100);

// ---- Wallet -------------------------------------------------------------
export async function recharge(_p: FormState, fd: FormData): Promise<FormState> {
  const amountMinor = rupeesToMinor(str(fd, 'amount'));
  const promoCode = str(fd, 'promoCode') || undefined;
  if (!Number.isFinite(amountMinor) || amountMinor < 100) return { fieldErrors: { amount: 'Enter an amount of at least ₹1.' } };
  try {
    const r = await authedApi<{ bonusMinor: number }>('/me/wallet/recharge', {
      method: 'POST', body: JSON.stringify({ amountMinor, promoCode, idempotencyKey: str(fd, 'idempotencyKey') || randomUUID() }),
    }, '/account/wallet');
    revalidatePath('/account', 'layout');
    const amt = (amountMinor / 100).toLocaleString('en-IN');
    return { ok: r.bonusMinor > 0 ? `₹${amt} added, plus ₹${(r.bonusMinor / 100).toLocaleString('en-IN')} bonus.` : `₹${amt} added to your wallet.` };
  } catch (e) { return fail(e); }
}

export async function checkPromo(code: string, amountRupees: number): Promise<{ bonusMinor?: number; error?: string }> {
  if (!code) return {};
  try {
    return await authedApi<{ bonusMinor: number }>('/me/wallet/promo-check', { method: 'POST', body: JSON.stringify({ code, amountMinor: Math.round(amountRupees * 100) }) }, '/account/wallet');
  } catch (e) {
    return { error: e instanceof ApiError ? e.message : 'Could not check this code.' };
  }
}

// ---- Consultations ------------------------------------------------------
export async function bookConsultation(_p: FormState, fd: FormData): Promise<FormState> {
  const mode = str(fd, 'mode');
  const scheduledLocal = str(fd, 'scheduledAt');
  const body = {
    astrologerId: str(fd, 'astrologerId'),
    type: str(fd, 'type'),
    mode,
    durationMinutes: Number(str(fd, 'durationMinutes')),
    ...(mode === 'scheduled' && scheduledLocal ? { scheduledAt: new Date(`${scheduledLocal}:00+05:30`).toISOString() } : {}),
    ...(str(fd, 'birthProfileId') ? { birthProfileId: str(fd, 'birthProfileId') } : {}),
    ...(str(fd, 'notes') ? { notes: str(fd, 'notes') } : {}),
    idempotencyKey: str(fd, 'idempotencyKey') || randomUUID(),
  };
  if (mode === 'scheduled' && !scheduledLocal) return { fieldErrors: { scheduledAt: 'Choose a date and time.' } };
  let code: string;
  try {
    const c = await authedApi<{ code: string }>('/me/consultations', { method: 'POST', body: JSON.stringify(body) }, `/astrologers`);
    code = c.code;
  } catch (e) {
    if (e instanceof ApiError && e.code === 'INSUFFICIENT_BALANCE') return { error: 'Your wallet balance is too low for this session. Recharge and try again.', fieldErrors: { wallet: 'low' } };
    return fail(e);
  }
  revalidatePath('/account', 'layout');
  redirect(`/account/consultations?booked=${encodeURIComponent(code)}`);
}

export async function cancelConsultation(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  try {
    await authedApi(`/me/consultations/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reason: str(fd, 'reason') || undefined }) }, '/account/consultations');
  } catch (e) { return fail(e); }
  revalidatePath('/account', 'layout');
  return { ok: 'Cancelled. The amount is back in your wallet.' };
}

export async function reviewConsultation(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const rating = Number(str(fd, 'rating'));
  if (!(rating >= 1 && rating <= 5)) return { fieldErrors: { rating: 'Choose a rating.' } };
  try {
    await authedApi(`/me/consultations/${id}/review`, { method: 'POST', body: JSON.stringify({ rating, comment: str(fd, 'comment') || undefined }) }, '/account/consultations');
  } catch (e) { return fail(e); }
  revalidatePath('/account/consultations');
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
    await authedApi(id ? `/birth-profiles/${id}` : '/birth-profiles', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) }, '/account/profiles');
  } catch (e) { return fail(e); }
  revalidatePath('/account', 'layout');
  redirect('/account/profiles?saved=1');
}

export async function deleteBirthProfile(id: string) {
  await authedApi(`/birth-profiles/${id}`, { method: 'DELETE' }, '/account/profiles');
  revalidatePath('/account', 'layout');
  redirect('/account/profiles?deleted=1');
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
    code = (await authedApi<{ code: string }>('/me/tickets', { method: 'POST', body: JSON.stringify(body) }, '/account/support')).code;
  } catch (e) { return fail(e); }
  revalidatePath('/account/support');
  redirect(`/account/support?created=${code}`);
}

export async function replyTicket(id: string, _p: FormState, fd: FormData): Promise<FormState> {
  const body = str(fd, 'body');
  if (!body) return { fieldErrors: { body: 'Write a message.' } };
  try {
    await authedApi(`/me/tickets/${id}/messages`, { method: 'POST', body: JSON.stringify({ body }) }, '/account/support');
  } catch (e) { return fail(e); }
  revalidatePath('/account/support');
  return { ok: 'Message sent.' };
}
