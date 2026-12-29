'use client';

import Link from 'next/link';
import { useCallback, useMemo, useState } from 'react';
import { FormikProvider, Form, setIn, useField, useFormikContext } from 'formik';
import { defaultRefs, isShown, type Field } from '@/lib/admin/resources';
import type { FormState } from '@/app/actions/admin';
import { useActionFormik } from '@/lib/forms/formik';
import { yup } from '@/lib/forms/schemas';
import { useSession } from '@/components/session/session-provider';
import { PhotoPicker } from '@/components/photo-editor';
import { AccountRoleField } from '@/components/admin/account-role-field';
import { useFieldError } from '@/components/ui/formik-fields';
import { Badge, Button, cx } from '@/components/ui';
import { humanize } from '@/lib/format';

type Option = { value: string; label: string; code?: string; app?: string };
const get = (obj: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);

const isPrivate = (f: Field, values: unknown) => !!f.privateWhen && get(values, f.privateWhen.field) === f.privateWhen.equals;

/**
 * For a field with `fixedWhen`: the option that is always ticked, and the only others to show. Those are extra roles the
 * record already had, which stay visible so that access is never hidden and can be removed. Undefined when it doesn't apply.
 */
function fixedChoice(f: Field, options: Option[], values: unknown, initial: unknown) {
  if (!f.fixedWhen || get(values, f.fixedWhen.field) !== f.fixedWhen.equals) return undefined;
  const fixed = options.find((o) => o.code === f.fixedWhen!.code);
  if (!fixed) return undefined;
  const had = get(initial, f.fixedWhen.field) === f.fixedWhen.equals ? (get(initial, f.name) as string[]) : [];
  return { fixed, extras: options.filter((o) => o !== fixed && had.includes(o.value)) };
}

const inputCls = 'mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none aria-[invalid=true]:border-danger';

function toInputValue(f: Field, v: unknown): unknown {
  if (f.type === 'boolean') return Boolean(v);
  if (f.type === 'flags') return Object.fromEntries((f.options ?? []).map((o) => [o, Boolean(get(v, o))]));
  if (f.type === 'refs') return Array.isArray(v) ? v.map((x) => String(typeof x === 'object' && x ? (x as { _id?: string })._id : x)) : [];
  if (v === undefined || v === null) return '';
  if (f.type === 'ref') return typeof v === 'object' ? String((v as { _id?: string })._id ?? '') : String(v);
  if (f.type === 'password') return '';
  if (f.type === 'money') return typeof v === 'number' ? String(v / 100) : '';
  if (f.type === 'tags') return Array.isArray(v) ? v.join(', ') : String(v);
  if (f.type === 'date') return String(v).slice(0, 10);
  if (f.type === 'datetime') {
    const d = new Date(String(v));
    if (Number.isNaN(d.getTime())) return '';
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }
  return String(v);
}

const emptyToUndef = (v: unknown, orig: unknown) => (orig === '' || orig === null ? undefined : v);

/** Yup rule for one admin field, from its type, options and `required` flag. */
function ruleFor(f: Field, isEdit: boolean): yup.AnySchema {
  const need = `${f.label} is required.`;
  const leaf = f.name.split('.').at(-1);
  switch (f.type) {
    case 'boolean': return yup.boolean();
    case 'refs': return yup.array(yup.string());
    case 'flags': return yup.object();
    case 'number': {
      const s = yup.number().transform(emptyToUndef).typeError(`${f.label} must be a number.`);
      return f.required ? s.required(need) : s;
    }
    case 'money': {
      const s = yup.number().transform(emptyToUndef).typeError(`${f.label} must be an amount.`).min(0, `${f.label} can’t be negative.`)
        .test('paise', 'Use at most 2 decimal places.', (v) => v === undefined || Math.abs(Math.round(v * 100) - v * 100) < 1e-6);
      return f.required ? s.required(need) : s;
    }
    case 'password': {
      const s = yup.string().min(10, 'At least 10 characters.').max(128, 'At most 128 characters.');
      return f.required && !isEdit ? s.required(need) : s;
    }
    default: {
      let s = yup.string().trim();
      if (f.type === 'email') s = s.email('Enter a valid email address.');
      if (f.type === 'select' && f.options) s = s.oneOf(['', ...f.options], `Choose a valid ${f.label.toLowerCase()}.`);
      if (f.type === 'datetime' || f.type === 'date') s = s.test('date', `Enter a valid ${f.type === 'date' ? 'date' : 'date and time'}.`, (v) => !v || !Number.isNaN(new Date(v).getTime()));
      if (f.type === 'tags') s = s.test('tags', 'Separate items with commas.', (v) => !v || v.split(',').every((t) => t.trim().length <= 60));
      if (f.placeholder?.startsWith('+') || leaf === 'mobile') s = s.transform((v: string) => v.replace(/[\s-]/g, '')).matches(/^\+[1-9]\d{7,14}$/, { message: 'Use +countrycode format, e.g. +919876543210.', excludeEmptyString: true });
      if (leaf === 'slug') s = s.matches(/^[a-z0-9-]+$/, { message: 'Lowercase letters, numbers and dashes.', excludeEmptyString: true });
      if (leaf === 'code' && f.placeholder && /^[A-Z_]+$/.test(f.placeholder)) s = s.matches(/^[A-Za-z0-9_-]+$/, { message: 'Letters, numbers, - and _ only.', excludeEmptyString: true });
      return f.required ? s.required(need) : s;
    }
  }
}

/** Dotted names (rates.chat) → nested yup.object shapes, matching Formik's nested values. */
function buildSchema(fields: Field[], isEdit: boolean) {
  type Tree = { [k: string]: Tree | yup.AnySchema };
  const tree: Tree = {};
  for (const f of fields) {
    const parts = f.name.split('.');
    let node = tree;
    parts.slice(0, -1).forEach((p) => { node = (node[p] ??= {}) as Tree; });
    node[parts.at(-1)!] = ruleFor(f, isEdit);
  }
  const toSchema = (t: Tree): yup.AnyObjectSchema =>
    yup.object(Object.fromEntries(Object.entries(t).map(([k, v]) => [k, yup.isSchema(v) ? v : toSchema(v as Tree)])));
  return toSchema(tree);
}

export function ResourceForm({
  fields, values, action, cancelHref, isEdit, refOptions, otherValues, readOnly = false, photoFor,
}: {
  fields: Field[];
  values?: Record<string, unknown>;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  cancelHref: string;
  isEdit: boolean;
  refOptions: Record<string, Option[]>;
  /** A second stored value for a field, offered next to it. */
  otherValues?: Record<string, string>;
  /** Shows the record without letting it be changed (Read without Write). */
  readOnly?: boolean;
  /** New records only: offers a profile photo, for every record or for these account types. */
  photoFor?: true | string[];
}) {
  const [photo, setPhoto] = useState<File>();
  const hasPhoto = (v: Record<string, unknown>) => !isEdit && !!photoFor && (photoFor === true || photoFor.includes(String(v.userType)));
  const isSuper = useSession().user?.userType === 'super_admin';
  const visible = useMemo(() => fields.filter((f) => (!f.superAdminOnly || isSuper) && !(isEdit ? f.createOnly : f.auto) && !(readOnly && f.type === 'password')), [fields, isEdit, readOnly, isSuper]);
  const initialValues = useMemo(() => visible.reduce<Record<string, unknown>>((acc, f) => setIn(acc, f.name, toInputValue(f, get(values, f.name))), {}), [visible, values]);
  const showing = useCallback((v: unknown) => visible.filter((f) => isShown(f, (k) => get(v, k)) && !(isEdit && !isSuper && isPrivate(f, v))), [visible, isEdit, isSuper]);
  const validationSchema = useMemo(() => yup.lazy((v) => buildSchema(showing(v), isEdit)), [showing, isEdit]);
  const { formik, state } = useActionFormik<Record<string, unknown>, FormState>({
    initialValues, validationSchema, action,
    // Next keeps visited pages in memory, so without this the next "New" form would open with these details, password included.
    onResult: (result, helpers) => { if (!isEdit && !result.error && !result.fieldErrors) { helpers.resetForm(); setPhoto(undefined); } },
    // Save what the form shows: the fixed option, plus the extra ones still ticked.
    prepare: (fd, v) => {
      if (photo && hasPhoto(v)) fd.set('photo', photo);
      for (const f of visible) {
        const choice = fixedChoice(f, refOptions[f.name] ?? [], v, initialValues);
        if (!choice) continue;
        const ticked = get(v, f.name) as string[];
        fd.delete(f.name);
        for (const o of [choice.fixed, ...choice.extras.filter((x) => ticked.includes(x.value))]) fd.append(f.name, o.value);
      }
    },
  });
  // The API reports nested problems on the parent key (e.g. "rates"), so show those on each child field too.
  const serverError = (name: string) => Object.entries(state.fieldErrors ?? {}).find(([k]) => name === k || name.startsWith(`${k}.`))?.[1]?.join(' ');
  const fieldError = (name: string) => { const e = formik.getFieldMeta(name); return e.touched && e.error ? String(e.error) : serverError(name); };
  /** New records: choosing an account type also ticks its role, replacing the ones ticked for the previous type. */
  const onPick = (name: string, value: string) => {
    if (isEdit) return;
    for (const f of visible) if (f.defaultBy?.field === name) formik.setFieldValue(f.name, defaultRefs(f, refOptions[f.name] ?? [], value));
  };
  const inShown = showing(formik.values).filter((f) => !f.hidden);
  const shown = inShown.filter((f) => !inShown.some((x) => x.rolesField === f.name)); // roles are part of the account type field
  const sections = [...new Set(shown.map((f) => f.section))];

  return (
    <FormikProvider value={formik}>
      <Form className="space-y-6" noValidate>
        {state.error && <div role="alert" className="rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">{state.error}</div>}
        {formik.submitCount > 0 && !formik.isValid && (
          <p role="alert" className="rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">Please fix the highlighted fields.</p>
        )}
        {readOnly && <p className="text-sm text-ink-600">View only. Your role can’t change this record.</p>}
        {hasPhoto(formik.values) && <PhotoPicker name={String(formik.values.name ?? formik.values.displayName ?? '')} file={photo} onChange={setPhoto} />}
        {sections.map((section) => (
          <fieldset key={section ?? ''} disabled={readOnly} className={cx('min-w-0', section && 'border-t border-line pt-6')}>
            {section && <legend className="float-left mb-5 w-full text-lg font-semibold text-ink-900">{section}</legend>}
            <div className="clear-both grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
              {shown.filter((f) => f.section === section).map((f) => (f.rolesField ? <AccountRoleField key={f.name} f={f} roles={visible.find((x) => x.name === f.rolesField)!} options={refOptions[f.rolesField] ?? []} isEdit={isEdit} error={fieldError(f.name) ?? fieldError(f.rolesField)} /> : <AdminField key={f.name} f={f} isEdit={isEdit} options={refOptions[f.name] ?? []} other={otherValues?.[f.name]} serverError={serverError(f.name)} onPick={onPick} />))}
            </div>
          </fieldset>
        ))}
        {!readOnly && <div className="flex items-center justify-end gap-3 border-t border-line pt-5">
          <Link href={cancelHref} className="rounded-full px-5 py-2.5 text-sm font-semibold text-ink-800 hover:bg-fundo">Cancel</Link>
          <Button type="submit" disabled={formik.isSubmitting}>{formik.isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}</Button>
        </div>}
      </Form>
    </FormikProvider>
  );
}

function AdminField({ f, isEdit, options, other, serverError, onPick }: { f: Field; isEdit: boolean; options: Option[]; other?: string; serverError?: string; onPick: (name: string, value: string) => void }) {
  const [field, , helpers] = useField(f.type === 'boolean' ? { name: f.name, type: 'checkbox' } : f.name);
  const { values, initialValues } = useFormikContext();
  const err = useFieldError(f.name) ?? serverError;
  const id = `f-${f.name.replace(/\./g, '-')}`;
  const a11y = { 'aria-invalid': !!err, 'aria-describedby': f.help || err ? `${id}-hint` : undefined };

  if (f.auto) {
    return (
      <div className="rounded-xl border border-line bg-fundo/60 px-4 py-3">
        <p className="flex items-center justify-between gap-3 text-sm font-medium text-ink-900">{f.label} <Badge tone={field.value ? 'success' : 'neutral'}>{field.value ? 'Yes' : 'No'}</Badge></p>
        {f.help && <p className="mt-1.5 text-xs text-ink-600">{f.help}</p>}
      </div>
    );
  }
  if (f.type === 'boolean') {
    return (
      <label className="flex items-center gap-3 rounded-xl border border-line bg-fundo/60 px-4 py-3 text-sm font-medium text-ink-900">
        <input type="checkbox" {...field} className="h-4 w-4 accent-ink-900" /> {f.label}
      </label>
    );
  }
  if (f.type === 'flags') {
    const flags = (field.value ?? {}) as Record<string, boolean>;
    return (
      <fieldset className={cx(f.wide && 'md:col-span-2')} aria-describedby={a11y['aria-describedby']}>
        <legend className="text-sm font-medium text-ink-900">{f.label}</legend>
        <div className="mt-1.5 flex flex-wrap gap-2">
          {f.options?.map((o) => (
            <label key={o} className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-4 py-2 text-sm has-[:checked]:border-ink-900 has-[:checked]:bg-primary-100">
              <input type="checkbox" name={`${f.name}.${o}`} checked={!!flags[o]} onChange={() => helpers.setValue({ ...flags, [o]: !flags[o] })} className="accent-ink-900" /> {f.optionLabels?.[o] ?? humanize(o)}
            </label>
          ))}
        </div>
        {(err || f.help) && <p id={`${id}-hint`} className={cx('mt-1.5 text-xs', err ? 'font-medium text-danger' : 'text-ink-600')}>{err ?? f.help}</p>}
      </fieldset>
    );
  }
  const value = (field.value ?? '') as string;
  const choice = f.type === 'refs' ? fixedChoice(f, options, values, initialValues) : undefined;
  const shown = choice ? [choice.fixed, ...choice.extras] : options;
  const help = choice ? `${choice.fixed.label} is set automatically for this account type.${choice.extras.length ? ' Untick the other roles to remove them.' : ''}` : isPrivate(f, values) ? f.privateWhen!.help : f.help;
  return (
    <div className={cx(f.wide && 'md:col-span-2')}>
      <label htmlFor={id} className="text-sm font-medium text-ink-900">
        {f.label} {f.required && <span className="text-danger" aria-hidden>*</span>}
      </label>
      {f.type === 'textarea' ? (
        <textarea id={id} {...field} value={value} rows={4} placeholder={f.placeholder} {...a11y} className={inputCls} />
      ) : f.type === 'select' || f.type === 'ref' ? (
        <select id={id} {...field} value={value} onChange={(e) => { field.onChange(e); onPick(f.name, e.target.value); }} {...a11y} className={inputCls}>
          {!(f.required && f.options?.length === 1 && value) && <option value="">{isEdit && f.type === 'select' ? '— unchanged —' : 'Select…'}</option>}
          {f.type === 'select' ? f.options?.map((o) => <option key={o} value={o}>{humanize(o)}</option>) : options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : f.type === 'refs' ? (
        <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-labelledby={id}>
          {shown.map((o) => {
            const list = (field.value as string[]) ?? [];
            const fixed = o === choice?.fixed;
            const checked = fixed || list.includes(o.value);
            return (
              <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm has-[:checked]:border-ink-900 has-[:checked]:bg-primary-100">
                <input type="checkbox" checked={checked} disabled={fixed} onChange={() => helpers.setValue(checked ? list.filter((x) => x !== o.value) : [...list, o.value])} className="accent-ink-900" /> {o.label}
              </label>
            );
          })}
        </div>
      ) : (
        <input
          id={id} {...field} value={value}
          type={f.type === 'money' || f.type === 'number' ? 'number' : f.type === 'datetime' ? 'datetime-local' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : f.type === 'password' ? 'password' : 'text'}
          step={f.type === 'money' ? '0.01' : f.type === 'number' ? 'any' : undefined}
          placeholder={f.placeholder} autoComplete={f.type === 'password' ? 'new-password' : undefined} {...a11y} className={inputCls}
        />
      )}
      {(err || help) && <p id={`${id}-hint`} className={cx('mt-1.5 text-xs', err ? 'font-medium text-danger' : 'text-ink-600')}>{err ?? help}</p>}
      {other && other !== value && (
        <p className="mt-1.5 text-xs text-ink-900">
          The astrologer profile has <strong className="break-all">{other}</strong>.{value ? ' Saving replaces it with the value above.' : ''}{' '}
          <button type="button" onClick={() => helpers.setValue(other)} className="font-semibold underline underline-offset-2">{value ? 'Use this instead' : 'Use this'}</button>
        </p>
      )}
    </div>
  );
}
