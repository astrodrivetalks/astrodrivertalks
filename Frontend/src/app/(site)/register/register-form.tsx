'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { register, type RegisterState } from '@/app/actions/auth';
import { Button } from '@/components/ui';
import { Field, FormMessage, inputCls } from '@/components/ui/form';

export function RegisterForm({ next }: { next?: string }) {
  const [s, action, pending] = useActionState<RegisterState, FormData>(register, {});
  const fe = s.fieldErrors ?? {};
  const v = s.values ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ''} />
      <Field id="name" label="Full name" error={fe.name}>
        <input id="name" name="name" autoComplete="name" defaultValue={v.name} aria-invalid={!!fe.name} className={inputCls} />
      </Field>
      <Field id="email" label="Email" error={fe.email}>
        <input id="email" name="email" type="email" autoComplete="email" defaultValue={v.email} aria-invalid={!!fe.email} className={inputCls} />
      </Field>
      <Field id="mobile" label="Mobile (optional)" error={fe.mobile} hint="International format, e.g. +919876543210">
        <input id="mobile" name="mobile" type="tel" autoComplete="tel" defaultValue={v.mobile} aria-invalid={!!fe.mobile} className={inputCls} />
      </Field>
      <Field id="password" label="Password" error={fe.password} hint="At least 8 characters with a letter and a number">
        <input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={!!fe.password} className={inputCls} />
      </Field>
      <FormMessage error={s.error} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? 'Creating account…' : 'Create account'}</Button>
      <p className="text-center text-xs text-ink-600">
        By continuing you agree to our <Link href="/p/terms" className="underline">Terms</Link> and <Link href="/p/privacy" className="underline">Privacy Policy</Link>.
      </p>
    </form>
  );
}
