'use client';

import { useActionState, useState } from 'react';
import { saveBirthProfile, type FormState } from '@/app/actions/customer';
import type { BirthProfile } from '@/lib/account/types';
import { CITIES } from '@/lib/account/cities';
import { Button } from '@/components/ui';
import { Field, FormMessage, inputCls } from '@/components/ui/form';

const RELATIONSHIPS = ['self', 'spouse', 'partner', 'child', 'father', 'mother', 'sibling', 'friend', 'other'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1).replace(/_/g, ' ');

export function BirthProfileForm({ profile }: { profile?: BirthProfile }) {
  const [s, action, pending] = useActionState<FormState, FormData>(saveBirthProfile.bind(null, profile?._id ?? null), {});
  const fe = s.fieldErrors ?? {};
  const bp = profile?.birthPlace;
  const [place, setPlace] = useState({ city: bp?.city ?? '', state: bp?.state ?? '', countryCode: bp?.countryCode ?? 'IN', latitude: bp?.latitude?.toString() ?? '', longitude: bp?.longitude?.toString() ?? '', timeZone: profile?.birthDetails.timeZone ?? 'Asia/Kolkata' });
  const [accuracy, setAccuracy] = useState(profile?.birthDetails.timeAccuracy ?? 'known');

  const onCity = (v: string) => {
    const m = CITIES.find((c) => c.city.toLowerCase() === v.trim().toLowerCase());
    setPlace((p) => (m ? { city: m.city, state: m.state, countryCode: m.country, latitude: String(m.lat), longitude: String(m.lng), timeZone: m.tz } : { ...p, city: v }));
  };
  const sel = (k: keyof typeof place) => ({ value: place[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setPlace((p) => ({ ...p, [k]: e.target.value })) });

  return (
    <form action={action} className="space-y-8" noValidate>
      <section className="grid gap-5 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-2">Who is this for?</h2>
        <Field id="profileName" label="Profile name" error={fe.profileName}>
          <input id="profileName" name="profileName" defaultValue={profile?.profileName} placeholder="e.g. Me, Amma, Arjun" aria-invalid={!!fe.profileName} className={inputCls} />
        </Field>
        <Field id="relationship" label="Relationship">
          <select id="relationship" name="relationship" defaultValue={profile?.relationship ?? 'self'} className={inputCls}>
            {RELATIONSHIPS.map((r) => <option key={r} value={r}>{cap(r)}</option>)}
          </select>
        </Field>
        <Field id="gender" label="Gender">
          <select id="gender" name="gender" defaultValue={profile?.birthDetails.gender ?? 'undisclosed'} className={inputCls}>
            {['female', 'male', 'other', 'undisclosed'].map((g) => <option key={g} value={g}>{g === 'undisclosed' ? 'Prefer not to say' : cap(g)}</option>)}
          </select>
        </Field>
        <label className="flex items-center gap-3 self-end rounded-xl border border-line bg-fundo/60 px-4 py-3 text-sm font-medium text-ink-900">
          <input type="checkbox" name="isDefault" defaultChecked={profile?.isDefault} className="h-4 w-4 accent-ink-900" /> Use as my default profile
        </label>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-2">Birth date and time</h2>
        <Field id="dateOfBirth" label="Date of birth" error={fe['birthDetails.dateOfBirth']}>
          <input id="dateOfBirth" name="dateOfBirth" type="date" max={new Date().toISOString().slice(0, 10)} defaultValue={profile?.birthDetails.dateOfBirth} aria-invalid={!!fe['birthDetails.dateOfBirth']} className={inputCls} />
        </Field>
        <Field id="timeAccuracy" label="How sure are you of the time?">
          <select id="timeAccuracy" name="timeAccuracy" value={accuracy} onChange={(e) => setAccuracy(e.target.value)} className={inputCls}>
            <option value="known">Exact (from birth record)</option>
            <option value="approximate">Approximate</option>
            <option value="unknown">I don&apos;t know</option>
          </select>
        </Field>
        {accuracy !== 'unknown' && (
          <Field id="localTime" label="Time of birth (local)" error={fe['birthDetails.localTime']}>
            <input id="localTime" name="localTime" type="time" defaultValue={profile?.birthDetails.localTime?.slice(0, 5)} aria-invalid={!!fe['birthDetails.localTime']} className={inputCls} />
          </Field>
        )}
        <Field id="timeZone" label="Time zone" error={fe['birthDetails.timeZone']}>
          <input id="timeZone" name="timeZone" {...sel('timeZone')} className={inputCls} />
        </Field>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-2">Place of birth</h2>
        <Field id="city" label="City or town" error={fe['birthPlace.city']} hint="Pick from the list to fill in coordinates">
          <input id="city" name="city" list="city-list" value={place.city} onChange={(e) => onCity(e.target.value)} autoComplete="off" aria-invalid={!!fe['birthPlace.city']} className={inputCls} />
          <datalist id="city-list">{CITIES.map((c) => <option key={c.city} value={c.city}>{[c.state, c.country].filter(Boolean).join(', ')}</option>)}</datalist>
        </Field>
        <Field id="state" label="State / region"><input id="state" name="state" {...sel('state')} className={inputCls} /></Field>
        <Field id="countryCode" label="Country code" error={fe['birthPlace.countryCode']}><input id="countryCode" name="countryCode" maxLength={2} {...sel('countryCode')} className={inputCls} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id="latitude" label="Latitude" error={fe['birthPlace.latitude']}><input id="latitude" name="latitude" inputMode="decimal" {...sel('latitude')} aria-invalid={!!fe['birthPlace.latitude']} className={inputCls} /></Field>
          <Field id="longitude" label="Longitude" error={fe['birthPlace.longitude']}><input id="longitude" name="longitude" inputMode="decimal" {...sel('longitude')} className={inputCls} /></Field>
        </div>
      </section>

      <section className="grid gap-5 sm:grid-cols-3">
        <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-3">Chart preferences</h2>
        <Field id="astrologySystem" label="System">
          <select id="astrologySystem" name="astrologySystem" defaultValue={profile?.preferences?.astrologySystem ?? 'vedic'} className={inputCls}><option value="vedic">Vedic</option><option value="western">Western</option></select>
        </Field>
        <Field id="chartStyle" label="Chart style">
          <select id="chartStyle" name="chartStyle" defaultValue={profile?.preferences?.chartStyle ?? 'south_indian'} className={inputCls}>
            {['south_indian', 'north_indian', 'east_indian', 'western'].map((c) => <option key={c} value={c}>{cap(c)}</option>)}
          </select>
        </Field>
        <Field id="language" label="Report language">
          <select id="language" name="language" defaultValue={profile?.preferences?.language ?? 'ta'} className={inputCls}><option value="ta">Tamil</option><option value="en">English</option></select>
        </Field>
      </section>

      <FormMessage error={s.error} />
      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : profile ? 'Save changes' : 'Create profile'}</Button>
      </div>
    </form>
  );
}
