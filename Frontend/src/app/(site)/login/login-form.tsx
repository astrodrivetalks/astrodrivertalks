'use client';

import { FormikProvider, Form } from 'formik';
import { login, type LoginState } from '@/app/actions/auth';
import { useActionFormik } from '@/lib/forms/formik';
import { loginSchema } from '@/lib/forms/schemas';
import { Alert, Button } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { TextField } from '@/components/ui/formik-fields';

export function LoginForm({ next, email = '', notice }: { next?: string; email?: string; notice?: string }) {
  const { formik, state } = useActionFormik<{ identifier: string; password: string; next: string }, LoginState>({
    initialValues: { identifier: email, password: '', next: next ?? '' },
    validationSchema: loginSchema,
    action: login,
  });
  return (
    <FormikProvider value={formik}>
      <Form className="space-y-5" noValidate>
        {notice && <Alert>{notice}</Alert>}
        <TextField name="identifier" id="identifier" label="Email or mobile" autoComplete="username" placeholder="you@example.com or 9876543210" />
        <TextField name="password" id="password" label="Password" type="password" autoComplete="current-password" />
        <FormMessage error={state.error} />
        <Button type="submit" disabled={formik.isSubmitting} className="w-full">{formik.isSubmitting ? 'Signing in…' : 'Sign in'}</Button>
      </Form>
    </FormikProvider>
  );
}
