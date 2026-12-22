'use client';

import { useActionState } from 'react';
import { login, type LoginState } from '@/app/actions/auth';
import { Button } from '@/components/ui';
import { Field, FormMessage, inputCls } from '@/components/ui/form';

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <input type="hidden" name="next" value={next ?? ''} />
      <Field id="identifier" label="Email or mobile">
        <input id="identifier" name="identifier" type="text" autoComplete="username" placeholder="you@example.com or +919876543210" defaultValue={state.identifier} required className={inputCls} />
      </Field>
      <Field id="password" label="Password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputCls} />
      </Field>
      <FormMessage error={state.error} />
      <Button type="submit" disabled={pending} className="w-full">{pending ? 'Signing in…' : 'Sign in'}</Button>
    </form>
  );
}
