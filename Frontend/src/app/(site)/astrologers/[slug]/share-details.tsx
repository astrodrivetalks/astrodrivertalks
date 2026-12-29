'use client';

import { useState } from 'react';
import { FormikProvider } from 'formik';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { removePerson, savePerson, type FormState } from '@/app/actions/customer';
import { Button, cx } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { SelectField, TextField } from '@/components/ui/formik-fields';
import { CITIES } from '@/lib/account/cities';
import { RELATIONSHIPS, relationshipLabel } from '@/lib/account/relationships';
import type { BirthProfile } from '@/lib/account/types';
import { formatDate } from '@/lib/format';
import { useActionFormik } from '@/lib/forms/formik';
import { personSchema } from '@/lib/forms/schemas';

export const NEW_PERSON = 'new';
interface Props {
  people: BirthProfile[];
  isTicked: (p: BirthProfile) => boolean;
  onTick: (p: BirthProfile, on: boolean) => void;
  /** The person being changed (NEW_PERSON for a new one). Kept by the booking form, which waits until it is saved. */
  editing: string | null;
  onEdit: (id: string | null) => void;
  userName?: string;
  canWrite: boolean;
  canDelete: boolean;
}

/** The people whose birth details can be shared with the astrologer: the customer's saved birth profiles, as a checklist. */
export function ShareDetails({ people, isTicked, onTick, editing, onEdit, userName, canWrite, canDelete }: Props) {
  const [error, setError] = useState<string>();
  const icon = 'flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-600 hover:bg-fundo hover:text-ink-900';

  async function remove(p: BirthProfile) {
    if (!window.confirm(`Delete ${p.profileName}? This removes the saved birth details from your account, also for sessions you already booked.`)) return;
    setError((await removePerson(p._id)).error);
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink-900">Share customer details</legend>
      <p className="mt-0.5 text-xs text-ink-600">Tick who this session is about. The astrologer sees only the people you tick. The price is for each person.</p>
      <ul className="mt-2 space-y-2">
        {people.map((p) => {
          const { dateOfBirth, localTime } = p.birthDetails;
          if (editing === p._id) return <li key={p._id}><PersonEditor person={p} hasSelf onDone={() => onEdit(null)} /></li>;
          return (
            <li key={p._id} className={cx('flex items-start gap-1 rounded-2xl border p-3', isTicked(p) ? 'border-ink-900 bg-primary-50' : 'border-line')}>
              <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <input type="checkbox" checked={isTicked(p)} onChange={(e) => onTick(p, e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-ink-900" />
                <span className="min-w-0 text-sm [overflow-wrap:anywhere]">
                  <span className="font-semibold text-ink-900">{p.profileName}</span> <span className="ml-1 inline-block rounded-full bg-fundo px-2 py-0.5 text-xs font-medium text-ink-800">{relationshipLabel(p.relationship)}</span>
                  <span className="mt-0.5 block text-xs text-ink-600">{formatDate(dateOfBirth)} · {localTime ? localTime.slice(0, 5) : 'time not known'} · {p.birthPlace.city}</span>
                </span>
              </label>
              {!editing && canWrite && <button type="button" onClick={() => onEdit(p._id)} aria-label={`Edit ${p.profileName}`} className={icon}><Pencil size={15} aria-hidden /></button>}
              {!editing && canDelete && <button type="button" onClick={() => void remove(p)} aria-label={`Delete ${p.profileName}`} className={icon}><Trash2 size={15} aria-hidden /></button>}
            </li>
          );
        })}
        {editing === NEW_PERSON && <li><PersonEditor hasSelf={people.some((p) => p.relationship === 'self')} userName={userName} onDone={() => onEdit(null)} /></li>}
      </ul>
      {error && <div className="mt-2"><FormMessage error={error} /></div>}
      {!editing && canWrite && (
        <button type="button" onClick={() => onEdit(NEW_PERSON)} className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-ink-400 text-sm font-semibold text-ink-900 hover:bg-fundo">
          <Plus size={16} aria-hidden /> Add person
        </button>
      )}
    </fieldset>
  );
}

/** Not a <form>: it is inside the booking form, where Enter would book and pay. */
function PersonEditor({ person, hasSelf, userName, onDone }: { person?: BirthProfile; hasSelf: boolean; userName?: string; onDone: () => void }) {
  const { formik, state } = useActionFormik<Record<'profileName' | 'relationship' | 'dateOfBirth' | 'localTime' | 'city', string>, FormState>({
    initialValues: {
      profileName: person?.profileName ?? (hasSelf ? '' : userName ?? ''), relationship: person?.relationship ?? (hasSelf ? '' : 'self'),
      dateOfBirth: person?.birthDetails.dateOfBirth ?? '', localTime: person?.birthDetails.localTime?.slice(0, 5) ?? '', city: person?.birthPlace.city ?? '',
    },
    validationSchema: personSchema,
    action: savePerson.bind(null, person ?? null),
    fieldMap: { birthDetails: 'dateOfBirth', birthPlace: 'city' },
    onResult: (r) => { if (r.ok) onDone(); },
  });
  return (
    <FormikProvider value={formik}>
      <div role="group" aria-label={person ? `Edit ${person.profileName}` : 'New person'} className="space-y-4 rounded-2xl border border-ink-900 bg-surface p-4"
        onKeyDown={(e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); if (!formik.isSubmitting) void formik.submitForm(); } }}>
        <TextField name="profileName" id="person-name" label="Customer name" maxLength={80} autoComplete="off" autoFocus />
        <SelectField name="relationship" id="person-relationship" label="Relationship">
          {!formik.values.relationship && <option value="">Select…</option>}
          {RELATIONSHIPS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </SelectField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField name="dateOfBirth" id="person-dob" label="Date of birth" type="date" min="1900-01-01" max={new Date().toISOString().slice(0, 10)} />
          <TextField name="localTime" id="person-time" label="Birth time" type="time" hint="Leave empty if not known" />
        </div>
        <TextField name="city" id="person-city" label="Birth place" list="person-cities" maxLength={100} autoComplete="off" placeholder="City or town" />
        <datalist id="person-cities">{CITIES.map((c) => <option key={c.city} value={c.city}>{[c.state, c.country].filter(Boolean).join(', ')}</option>)}</datalist>
        <FormMessage error={state.error} />
        <div className="flex gap-2">
          <Button size="sm" onClick={() => void formik.submitForm()} type="button" disabled={formik.isSubmitting}>{formik.isSubmitting ? 'Saving…' : 'Save'}</Button>
          <Button size="sm" variant="ghost" type="button" onClick={onDone} disabled={formik.isSubmitting}>Cancel</Button>
        </div>
      </div>
    </FormikProvider>
  );
}
