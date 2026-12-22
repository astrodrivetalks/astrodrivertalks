'use client';

import { setIn, useFormik, type FormikConfig, type FormikErrors, type FormikHelpers, type FormikValues } from 'formik';
import { useRef, useState } from 'react';

/** What every form handler in app/actions returns. */
export type ActionResult = { error?: string; ok?: string; fieldErrors?: Record<string, string | string[] | undefined> };

/**
 * Formik values → FormData, so the existing form handlers (app/actions/*) keep working unchanged.
 * Nested objects become dotted names (rates.chat), arrays repeat the name, `true` becomes "on" like a checkbox.
 */
export function toFormData(values: Record<string, unknown>, prefix = '', fd = new FormData()): FormData {
  for (const [k, v] of Object.entries(values)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v === undefined || v === null || v === false) continue;
    if (v === true) fd.append(key, 'on');
    else if (Array.isArray(v)) v.forEach((x) => fd.append(key, String(x)));
    else if (typeof v === 'object') toFormData(v as Record<string, unknown>, key, fd);
    else fd.append(key, String(v));
  }
  return fd;
}

/**
 * useFormik wired to a form handler: validates with the Yup schema in the browser first, then calls the handler,
 * and puts any errors the API sends back onto the matching fields.
 * `fieldMap` renames server field names to form field names, e.g. { 'birthDetails.dateOfBirth': 'dateOfBirth' }.
 */
export function useActionFormik<V extends FormikValues, S extends ActionResult>({
  initialValues, validationSchema, action, fieldMap, prepare, onResult, enableReinitialize,
}: {
  initialValues: V;
  validationSchema?: FormikConfig<V>['validationSchema'];
  action: (prev: S, fd: FormData) => Promise<S | undefined>;
  fieldMap?: Record<string, string>;
  /** Last chance to adjust the FormData, e.g. add an idempotency key. */
  prepare?: (fd: FormData, values: V) => void;
  onResult?: (result: S, helpers: FormikHelpers<V>) => void;
  enableReinitialize?: boolean;
}) {
  const [state, setState] = useState<S>({} as S);
  const last = useRef(state);
  const formik = useFormik<V>({
    initialValues,
    validationSchema,
    enableReinitialize,
    onSubmit: async (values, helpers) => {
      const fd = toFormData(values);
      prepare?.(fd, values);
      const result = ((await action(last.current, fd)) ?? {}) as S;
      last.current = result;
      setState(result);
      if (result.fieldErrors) {
        let errors: FormikErrors<V> = {};
        for (const [k, v] of Object.entries(result.fieldErrors)) {
          if (v) errors = setIn(errors, fieldMap?.[k] ?? k, Array.isArray(v) ? v.join(' ') : v);
        }
        helpers.setErrors(errors);
      }
      onResult?.(result, helpers);
    },
  });
  return { formik, state, setState };
}
