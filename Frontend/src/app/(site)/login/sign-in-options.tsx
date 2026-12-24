'use client';

import { useState } from 'react';
import { OtpSignIn } from '@/components/site/otp-sign-in';
import { GoogleSignIn } from '@/components/site/google-sign-in';
import { MfaGate } from '@/components/site/mfa-gate';
import { LoginForm } from './login-form';

export function SignInOptions({ next }: { next?: string }) {
  // Staff and admin accounts can't use one-time codes (the API refuses them), so admin links open the password form.
  const [password, setPassword] = useState(/^\/admin(\/|\?|$)/.test(next ?? ''));
  // Set when Google was accepted for a staff account that still has to set up its authenticator with the password.
  const [staff, setStaff] = useState<{ email: string; notice: string }>();
  return (
    <MfaGate>
      {password ? <LoginForm key={staff?.email} next={next} {...staff} /> : <OtpSignIn next={next} />}
      <div className="my-6 flex items-center gap-3 text-xs text-ink-600"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
      <button type="button" onClick={() => setPassword(!password)} className="w-full rounded-full border border-line py-2.5 text-sm font-semibold text-ink-900 hover:bg-fundo">
        {password ? 'Sign in with a one-time code' : 'Sign in with password'}
      </button>
      <GoogleSignIn next={next} onUsePassword={(email, notice) => { setStaff({ email, notice }); setPassword(true); }} />
    </MfaGate>
  );
}
