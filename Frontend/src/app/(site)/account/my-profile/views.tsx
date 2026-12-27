'use client';

import Link from 'next/link';
import { Form, FormikProvider, useField } from 'formik';
import { saveMyProfile, type FormState } from '@/app/actions/customer';
import { NoProfile, ProfileNotice } from '@/components/astrologer/profile-notice';
import { OnlineSwitch } from '@/components/astrologer/online-switch';
import { PhotoEditor } from '@/components/photo-editor';
import { QueryView } from '@/components/session/query-view';
import { useSession } from '@/components/session/session-provider';
import { Button, Card, cx, Skeleton, Stars, StatusBadge } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { FieldError, SelectField, TextareaField, TextField } from '@/components/ui/formik-fields';
import type { AstrologerProfile } from '@/lib/account/types';
import { useApi } from '@/lib/api/use-api';
import { formatMoney, humanize, LANGUAGE_NAMES } from '@/lib/format';
import { useActionFormik } from '@/lib/forms/formik';
import { astrologerProfileSchema } from '@/lib/forms/schemas';
import { can } from '@/lib/permissions';

const SKILLS = ['vedic', 'kp', 'numerology', 'tarot', 'vastu', 'palmistry', 'prashna'];
const GENDERS = { undisclosed: 'Prefer not to say', female: 'Female', male: 'Male', other: 'Other' };

export function MyProfiles() {
  const q = useApi<AstrologerProfile[]>('/me/astrologer/profiles');
  return <QueryView q={q} skeleton={<Skeleton className="h-[520px]" />}>{(list) => (list.length ? <>{list.map((p) => <ProfileCard key={p._id} p={p} />)}</> : <NoProfile />)}</QueryView>;
}

function ProfileCard({ p }: { p: AstrologerProfile }) {
  const canWrite = can(useSession().user, 'APP_ASTRO_PROFILE', 'WRITE');
  return (
    <div className="mb-10">
      <ProfileNotice p={p} />
      <Card className="mb-6 p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink-900">{p.displayName}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-600"><Stars value={p.rating} /> {p.reviewCount} reviews · {p.consultationCount} sessions</p>
          </div>
          <OnlineSwitch p={p} />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-line pt-5 text-sm sm:grid-cols-3">
          <Fact label="Profile"><StatusBadge value={p.status} /></Fact>
          <Fact label="KYC"><StatusBadge value={p.kycStatus} /></Fact>
          <Fact label="Commission">{p.commissionPercent ?? 0}%</Fact>
          {([['Chat', 'chat'], ['Call', 'audio'], ['Video', 'video']] as const).map(([label, m]) => <Fact key={m} label={`${label} rate`}>{p.rates?.[m] ? `${formatMoney(p.rates[m])} / min` : 'Not set'}</Fact>)}
        </dl>
        <p className="mt-4 text-xs text-ink-600">Your name, rates and commission are set by our team. To change them, <Link href="/account/support" className="font-semibold underline underline-offset-2">contact support</Link>. Choose chat, call and video under <Link href="/account/consultations" className="font-semibold underline underline-offset-2">Consultations</Link>.</p>
      </Card>
      {canWrite && <Card className="mb-6 p-6"><PhotoEditor path="/me/photo" name={p.displayName} photo={p.photoUrl} hint="Customers see this on your public page. The centre of the picture is used." /></Card>}
      <ProfileForm p={p} />
    </div>
  );
}

const Fact = ({ label, children }: { label: string; children: React.ReactNode }) => <div><dt className="text-xs text-ink-600">{label}</dt><dd className="mt-1 font-semibold text-ink-900">{children}</dd></div>;

function ProfileForm({ p }: { p: AstrologerProfile }) {
  const canWrite = can(useSession().user, 'APP_ASTRO_PROFILE', 'WRITE');
  const { formik, state } = useActionFormik<Record<string, unknown>, FormState>({
    initialValues: {
      headline: p.headline ?? '', bio: p.bio ?? '', city: p.city ?? '', gender: p.gender ?? 'undisclosed', experienceYears: String(p.experienceYears ?? ''),
      languages: p.languages, specializations: p.specializations,
    },
    enableReinitialize: true, // shows changes an admin made meanwhile
    validationSchema: astrologerProfileSchema,
    action: saveMyProfile.bind(null, p._id),
  });
  return (
    <Card className="p-6">
      <FormikProvider value={formik}>
        <Form noValidate>
          <fieldset disabled={!canWrite} className="grid grid-cols-1 min-w-0 gap-5 sm:grid-cols-2">
            <TextField name="headline" label="Headline" hint="One line under your name, e.g. Vedic astrologer for career and marriage" maxLength={140} className="sm:col-span-2" />
            <TextareaField name="bio" label="About you" rows={6} className="sm:col-span-2" />
            <TextField name="city" label="City" />
            <TextField name="experienceYears" label="Experience (years)" type="number" inputMode="numeric" min={0} max={80} />
            <SelectField name="gender" label="Gender">{Object.entries(GENDERS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</SelectField>
            <Chips name="languages" label="Languages you speak" options={Object.keys(LANGUAGE_NAMES)} labelOf={(v) => LANGUAGE_NAMES[v] ?? humanize(v)} />
            <Chips name="specializations" label="Specializations" options={SKILLS} labelOf={(v) => (v === 'kp' ? 'KP' : humanize(v))} />
          </fieldset>
          <div className="mt-5"><FormMessage error={state.error} ok={formik.dirty ? undefined : state.ok} /></div>
          {canWrite ? <Button type="submit" className="mt-4" disabled={formik.isSubmitting || !formik.dirty}>{formik.isSubmitting ? 'Saving…' : 'Save profile'}</Button>
            : <p className="text-sm text-ink-600">View only. Your role can’t change this.</p>}
        </Form>
      </FormikProvider>
    </Card>
  );
}

/** Pick any number. Values an admin added that aren't in the list stay available. */
function Chips({ name, label, options, labelOf }: { name: string; label: string; options: string[]; labelOf: (v: string) => string }) {
  const [field, meta, helpers] = useField<string[]>(name);
  const all = [...new Set([...options, ...(meta.initialValue ?? [])])];
  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="text-sm font-medium text-ink-900">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {all.map((v) => {
          const on = field.value.includes(v);
          return (
            <label key={v} className={cx('flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1.5 text-sm', on ? 'border-ink-900 bg-primary-100' : 'border-line')}>
              <input type="checkbox" checked={on} onChange={() => helpers.setValue(on ? field.value.filter((x) => x !== v) : [...field.value, v])} className="accent-ink-900" /> {labelOf(v)}
            </label>
          );
        })}
      </div>
      <FieldError name={name} />
    </fieldset>
  );
}
