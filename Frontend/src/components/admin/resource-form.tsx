'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import type { Field } from '@/lib/admin/resources';
import type { FormState } from '@/app/actions/admin';
import { Button, cx } from '@/components/ui';
import { humanize } from '@/lib/format';

type Option = { value: string; label: string };
const get = (obj: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);

const inputCls = 'mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none';

function toInputValue(f: Field, v: unknown): string {
  if (v === undefined || v === null) return '';
  if (f.type === 'money') return typeof v === 'number' ? String(v / 100) : '';
  if (f.type === 'tags') return Array.isArray(v) ? v.join(', ') : String(v);
  if (f.type === 'date') return String(v).slice(0, 10);
  if (f.type === 'datetime') {
    const d = new Date(String(v));
    if (Number.isNaN(d.getTime())) return '';
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
  }
  return String(v);
}

export function ResourceForm({
  fields, values, action, cancelHref, isEdit, refOptions,
}: {
  fields: Field[];
  values?: Record<string, unknown>;
  action: (prev: FormState, fd: FormData) => Promise<FormState>;
  cancelHref: string;
  isEdit: boolean;
  refOptions: Record<string, Option[]>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const visible = fields.filter((f) => !(isEdit && f.createOnly));
  const errorFor = (name: string) => state.fieldErrors?.[name] ?? state.fieldErrors?.[name.split('.')[0]];

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.error && (
        <div role="alert" className="rounded-2xl border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
          {state.error}
        </div>
      )}
      <div className="grid grid-cols-1 gap-x-6 gap-y-5 md:grid-cols-2">
        {visible.map((f) => {
          const v = get(values, f.name);
          const err = errorFor(f.name);
          const id = `f-${f.name.replace(/\./g, '-')}`;
          const describedBy = f.help || err ? `${id}-hint` : undefined;

          if (f.type === 'boolean') {
            return (
              <label key={f.name} className="flex items-center gap-3 rounded-xl border border-line bg-fundo/60 px-4 py-3 text-sm font-medium text-ink-900">
                <input type="checkbox" name={f.name} defaultChecked={Boolean(v)} className="h-4 w-4 accent-ink-900" />
                {f.label}
              </label>
            );
          }
          return (
            <div key={f.name} className={cx(f.wide && 'md:col-span-2')}>
              <label htmlFor={id} className="text-sm font-medium text-ink-900">
                {f.label} {f.required && <span className="text-danger" aria-hidden>*</span>}
              </label>
              {f.type === 'textarea' ? (
                <textarea id={id} name={f.name} rows={4} defaultValue={toInputValue(f, v)} placeholder={f.placeholder} aria-describedby={describedBy} aria-invalid={!!err} className={inputCls} />
              ) : f.type === 'select' ? (
                <select id={id} name={f.name} defaultValue={toInputValue(f, v)} aria-describedby={describedBy} aria-invalid={!!err} className={inputCls}>
                  <option value="">{isEdit ? '— unchanged —' : 'Select…'}</option>
                  {f.options?.map((o) => <option key={o} value={o}>{humanize(o)}</option>)}
                </select>
              ) : f.type === 'ref' ? (
                <select id={id} name={f.name} defaultValue={typeof v === 'object' && v ? String((v as { _id?: string })._id) : toInputValue(f, v)} aria-invalid={!!err} className={inputCls}>
                  <option value="">Select…</option>
                  {(refOptions[f.name] ?? []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : f.type === 'refs' ? (
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {(refOptions[f.name] ?? []).map((o) => {
                    const selected = Array.isArray(v) && v.map(String).includes(o.value);
                    return (
                      <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded-full border border-line px-3 py-1.5 text-sm has-[:checked]:border-ink-900 has-[:checked]:bg-primary-100">
                        <input type="checkbox" name={f.name} value={o.value} defaultChecked={selected} className="accent-ink-900" /> {o.label}
                      </label>
                    );
                  })}
                </div>
              ) : (
                <input
                  id={id}
                  name={f.name}
                  type={f.type === 'money' || f.type === 'number' ? 'number' : f.type === 'datetime' ? 'datetime-local' : f.type === 'date' ? 'date' : f.type === 'email' ? 'email' : f.type === 'password' ? 'password' : 'text'}
                  step={f.type === 'money' ? '0.01' : f.type === 'number' ? 'any' : undefined}
                  defaultValue={f.type === 'password' ? '' : toInputValue(f, v)}
                  placeholder={f.placeholder}
                  autoComplete={f.type === 'password' ? 'new-password' : undefined}
                  aria-describedby={describedBy}
                  aria-invalid={!!err}
                  className={inputCls}
                />
              )}
              {(err || f.help) && (
                <p id={`${id}-hint`} className={cx('mt-1.5 text-xs', err ? 'text-danger' : 'text-ink-600')}>
                  {err ? err.join(' ') : f.help}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-end gap-3 border-t border-line pt-5">
        <Link href={cancelHref} className="rounded-full px-5 py-2.5 text-sm font-semibold text-ink-800 hover:bg-fundo">Cancel</Link>
        <Button type="submit" disabled={pending}>{pending ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}</Button>
      </div>
    </form>
  );
}
