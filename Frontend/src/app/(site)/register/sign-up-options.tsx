'use client';

import { useState } from 'react';
import { OtpSignIn } from '@/components/site/otp-sign-in';
import { RegisterForm } from './register-form';

export function SignUpOptions({ next }: { next?: string }) {
  const [password, setPassword] = useState(false);
  return (
    <>
      {password ? <RegisterForm next={next} /> : <OtpSignIn next={next} askName />}
      <div className="my-6 flex items-center gap-3 text-xs text-ink-600"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
      <button type="button" onClick={() => setPassword(!password)} className="w-full rounded-full border border-line py-2.5 text-sm font-semibold text-ink-900 hover:bg-fundo">
        {password ? 'Sign up with phone or email code' : 'Sign up with a password'}
      </button>
    </>
  );
}
