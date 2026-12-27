'use client';

import { FormikProvider, Form } from 'formik';
import { saveBirthProfile, type FormState } from '@/app/actions/customer';
import type { BirthProfile } from '@/lib/account/types';
import { CITIES } from '@/lib/account/cities';
import { useActionFormik } from '@/lib/forms/formik';
import { birthProfileSchema } from '@/lib/forms/schemas';
import { Button } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { CheckboxField, SelectField, TextField } from '@/components/ui/formik-fields';

const RELATIONSHIPS = ['self', 'spouse', 'partner', 'child', 'father', 'mother', 'sibling', 'friend', 'other'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1).replace(/_/g, ' ');

// API error names → form field names
const FIELD_MAP = {
  'birthDetails.dateOfBirth': 'dateOfBirth', 'birthDetails.localTime': 'localTime', 'birthDetails.timeZone': 'timeZone',
  'birthPlace.city': 'city', 'birthPlace.countryCode': 'countryCode', 'birthPlace.latitude': 'latitude', 'birthPlace.longitude': 'longitude',
};

export function BirthProfileForm({ profile, readOnly = false }: { profile?: BirthProfile; readOnly?: boolean }) {
  const bp = profile?.birthPlace;
  const { formik, state } = useActionFormik({
    initialValues: {
      profileName: profile?.profileName ?? '',
      relationship: profile?.relationship ?? 'self',
      gender: profile?.birthDetails.gender ?? 'undisclosed',
      isDefault: !!profile?.isDefault,
      dateOfBirth: profile?.birthDetails.dateOfBirth ?? '',
      timeAccuracy: profile?.birthDetails.timeAccuracy ?? 'known',
      localTime: profile?.birthDetails.localTime?.slice(0, 5) ?? '',
      timeZone: profile?.birthDetails.timeZone ?? 'Asia/Kolkata',
      city: bp?.city ?? '',
      state: bp?.state ?? '',
      countryCode: bp?.countryCode ?? 'IN',
      latitude: bp?.latitude?.toString() ?? '',
      longitude: bp?.longitude?.toString() ?? '',
      astrologySystem: profile?.preferences?.astrologySystem ?? 'vedic',
      chartStyle: profile?.preferences?.chartStyle ?? 'south_indian',
      language: profile?.preferences?.language ?? 'ta',
    },
    validationSchema: birthProfileSchema,
    action: saveBirthProfile.bind(null, profile?._id ?? null) as (p: FormState, fd: FormData) => Promise<FormState>,
    fieldMap: FIELD_MAP,
  });

  // Picking a known city fills in its region, country, coordinates and time zone.
  const onCity = (v: string) => {
    formik.setFieldValue('city', v);
    const m = CITIES.find((c) => c.city.toLowerCase() === v.trim().toLowerCase());
    if (m) formik.setValues({ ...formik.values, city: m.city, state: m.state, countryCode: m.country, latitude: String(m.lat), longitude: String(m.lng), timeZone: m.tz });
  };

  return (
    <FormikProvider value={formik}>
      <Form noValidate>
        <fieldset disabled={readOnly} className="min-w-0 space-y-8">
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-2">Who is this for?</h2>
          <TextField name="profileName" id="profileName" label="Profile name" placeholder="e.g. Me, Amma, Arjun" maxLength={80} />
          <SelectField name="relationship" id="relationship" label="Relationship">
            {RELATIONSHIPS.map((r) => <option key={r} value={r}>{cap(r)}</option>)}
          </SelectField>
          <SelectField name="gender" id="gender" label="Gender">
            {['female', 'male', 'other', 'undisclosed'].map((g) => <option key={g} value={g}>{g === 'undisclosed' ? 'Prefer not to say' : cap(g)}</option>)}
          </SelectField>
          <CheckboxField name="isDefault" label="Use as my default profile" className="self-end" />
        </section>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-2">Birth date and time</h2>
          <TextField name="dateOfBirth" id="dateOfBirth" label="Date of birth" type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} />
          <SelectField name="timeAccuracy" id="timeAccuracy" label="How sure are you of the time?">
            <option value="known">Exact (from birth record)</option>
            <option value="approximate">Approximate</option>
            <option value="unknown">I don&apos;t know</option>
          </SelectField>
          {formik.values.timeAccuracy !== 'unknown' && <TextField name="localTime" id="localTime" label="Time of birth (local)" type="time" />}
          <TextField name="timeZone" id="timeZone" label="Time zone" placeholder="Asia/Kolkata" />
        </section>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-2">Place of birth</h2>
          <div>
            <TextField name="city" id="city" label="City or town" list="city-list" autoComplete="off" hint="Pick from the list to fill in coordinates" onChange={(e) => onCity(e.target.value)} />
            <datalist id="city-list">{CITIES.map((c) => <option key={c.city} value={c.city}>{[c.state, c.country].filter(Boolean).join(', ')}</option>)}</datalist>
          </div>
          <TextField name="state" id="state" label="State / region" />
          <TextField name="countryCode" id="countryCode" label="Country code" maxLength={2} onChange={(e) => formik.setFieldValue('countryCode', e.target.value.toUpperCase())} />
          <div className="grid grid-cols-2 gap-3">
            <TextField name="latitude" id="latitude" label="Latitude" inputMode="decimal" />
            <TextField name="longitude" id="longitude" label="Longitude" inputMode="decimal" />
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <h2 className="font-display text-lg font-semibold text-ink-900 sm:col-span-3">Chart preferences</h2>
          <SelectField name="astrologySystem" id="astrologySystem" label="System"><option value="vedic">Vedic</option><option value="western">Western</option></SelectField>
          <SelectField name="chartStyle" id="chartStyle" label="Chart style">
            {['south_indian', 'north_indian', 'east_indian', 'western'].map((c) => <option key={c} value={c}>{cap(c)}</option>)}
          </SelectField>
          <SelectField name="language" id="language" label="Report language"><option value="ta">Tamil</option><option value="en">English</option></SelectField>
        </section>

        <FormMessage error={state.error} />
        {!readOnly && <div className="flex gap-3">
          <Button type="submit" disabled={formik.isSubmitting}>{formik.isSubmitting ? 'Saving…' : profile ? 'Save changes' : 'Create profile'}</Button>
        </div>}
        </fieldset>
      </Form>
    </FormikProvider>
  );
}
