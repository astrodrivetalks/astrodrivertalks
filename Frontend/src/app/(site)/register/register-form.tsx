'use client';

import Link from 'next/link';
import { FormikProvider, Form } from 'formik';
import { register, type RegisterState } from '@/app/actions/auth';
import { useActionFormik } from '@/lib/forms/formik';
import { registerSchema } from '@/lib/forms/schemas';
import { Button } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { TextField } from '@/components/ui/formik-fields';

export function RegisterForm({ next }: { next?: string }) {
  const { formik, state } = useActionFormik<{ name: string; email: string; mobile: string; password: string; next: string }, RegisterState>({
    initialValues: { name: '', email: '', mobile: '', password: '', next: next ?? '' },
    validationSchema: registerSchema,
    action: register,
  });
  return (
    <FormikProvider value={formik}>
      <Form className="space-y-5" noValidate>
        <TextField name="name" id="name" label="Full name" autoComplete="name" />
        <TextField name="email" id="email" label="Email" type="email" autoComplete="email" />
        <TextField name="mobile" id="mobile" label="Mobile (optional)" type="tel" autoComplete="tel" hint="International format, e.g. +919876543210" />
        <TextField name="password" id="password" label="Password" type="password" autoComplete="new-password" hint="At least 8 characters with a letter and a number" />
        <FormMessage error={state.error} />
        <Button type="submit" disabled={formik.isSubmitting} className="w-full">{formik.isSubmitting ? 'Creating account…' : 'Create account'}</Button>
        <p className="text-center text-xs text-ink-600">
          By continuing you agree to our <Link href="/p/terms" className="underline">Terms</Link> and <Link href="/p/privacy" className="underline">Privacy Policy</Link>.
        </p>
      </Form>
    </FormikProvider>
  );
}
