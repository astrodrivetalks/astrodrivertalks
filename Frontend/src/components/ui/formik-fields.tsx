'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useField, useFormikContext } from 'formik';
import { cx } from './index';
import { Field, inputCls } from './form';

const idFor = (name: string, id?: string) => id ?? `f-${name.replace(/[.[\]]/g, '-')}`;

/** The field's error once it has been touched or the form was submitted. */
export function useFieldError(name: string): string | undefined {
  const [, meta] = useField(name);
  const { submitCount } = useFormikContext();
  const e = meta.error as unknown;
  return (meta.touched || submitCount > 0) && e ? (Array.isArray(e) ? e.join(' ') : String(e)) : undefined;
}

type Base = { name: string; label: string; hint?: string; className?: string; inputClassName?: string; required?: boolean; labelHidden?: boolean };

function Wrap({ id, label, hint, error, className, required, labelHidden, children }: Omit<Base, 'name' | 'inputClassName'> & { id: string; error?: string; children: ReactNode }) {
  if (labelHidden) {
    return (
      <div className={className}>
        <label htmlFor={id} className="sr-only">{label}</label>
        {children}
        {error && <p id={`${id}-error`} className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
      </div>
    );
  }
  return <Field id={id} label={required ? `${label} *` : label} error={error} hint={hint} className={className}>{children}</Field>;
}

const a11y = (id: string, error?: string) => ({ 'aria-invalid': !!error, 'aria-describedby': error ? `${id}-error` : undefined });

export function TextField({ name, label, hint, className, inputClassName, required, labelHidden, ...rest }: Base & Omit<ComponentProps<'input'>, 'name'>) {
  const [field] = useField(name);
  const error = useFieldError(name);
  const id = idFor(name, rest.id);
  return (
    <Wrap {...{ id, label, hint, error, className, required, labelHidden }}>
      <input {...field} value={field.value ?? ''} {...rest} id={id} {...a11y(id, error)} className={cx(inputCls, inputClassName)} />
    </Wrap>
  );
}

export function TextareaField({ name, label, hint, className, inputClassName, required, labelHidden, ...rest }: Base & Omit<ComponentProps<'textarea'>, 'name'>) {
  const [field] = useField(name);
  const error = useFieldError(name);
  const id = idFor(name, rest.id);
  return (
    <Wrap {...{ id, label, hint, error, className, required, labelHidden }}>
      <textarea {...field} value={field.value ?? ''} {...rest} id={id} {...a11y(id, error)} className={cx(inputCls, inputClassName)} />
    </Wrap>
  );
}

export function SelectField({ name, label, hint, className, inputClassName, required, labelHidden, children, ...rest }: Base & Omit<ComponentProps<'select'>, 'name'>) {
  const [field] = useField(name);
  const error = useFieldError(name);
  const id = idFor(name, rest.id);
  return (
    <Wrap {...{ id, label, hint, error, className, required, labelHidden }}>
      <select {...field} value={field.value ?? ''} {...rest} id={id} {...a11y(id, error)} className={cx(inputCls, inputClassName)}>{children}</select>
    </Wrap>
  );
}

export function CheckboxField({ name, label, className }: { name: string; label: ReactNode; className?: string }) {
  const [field] = useField({ name, type: 'checkbox' });
  return (
    <label className={cx('flex items-center gap-3 rounded-xl border border-line bg-fundo/60 px-4 py-3 text-sm font-medium text-ink-900', className)}>
      <input type="checkbox" {...field} className="h-4 w-4 accent-ink-900" /> {label}
    </label>
  );
}

/** Error line for a value set by buttons rather than an input (e.g. star rating). */
export function FieldError({ name }: { name: string }) {
  const error = useFieldError(name);
  return error ? <p role="alert" className="mt-1.5 text-xs font-medium text-danger">{error}</p> : null;
}
