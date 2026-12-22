'use client';

import { useState } from 'react';
import { OtpSignIn } from '@/components/site/otp-sign-in';
import { LoginForm } from './login-form';

export function SignInOptions({ next }: { next?: string }) {
  const [password, setPassword] = useState(false);
  return (
    <>
      {password ? <LoginForm next={next} /> : <OtpSignIn next={next} />}
      <div className="my-6 flex items-center gap-3 text-xs text-ink-600"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
      <button type="button" onClick={() => setPassword(!password)} className="w-full rounded-full border border-line py-2.5 text-sm font-semibold text-ink-900 hover:bg-fundo">
        {password ? 'Sign in with a one-time code' : 'Sign in with password'}
      </button>
    </>
  );
}
