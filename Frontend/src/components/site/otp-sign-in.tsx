'use client';

import { useEffect, useState, useTransition } from 'react';
import { Mail, Smartphone } from 'lucide-react';
import { sendCode, verifyCode, type OtpMethod, type OtpResult } from '@/app/actions/auth';
import { FormikProvider, Form, useField, useFormik } from 'formik';
import { Button, cx } from '@/components/ui';
import { Field, FormMessage } from '@/components/ui/form';
import { TextField, useFieldError } from '@/components/ui/formik-fields';
import { otpCodeSchema, otpEnterSchema } from '@/lib/forms/schemas';

/** The API only texts these countries: keep in step with SMS_COUNTRY_CODES in the backend. */
const COUNTRIES = [
  { code: '+91', label: '🇮🇳 +91' }, { code: '+94', label: '🇱🇰 +94' }, { code: '+65', label: '🇸🇬 +65' },
  { code: '+60', label: '🇲🇾 +60' }, { code: '+971', label: '🇦🇪 +971' }, { code: '+44', label: '🇬🇧 +44' }, { code: '+1', label: '🇺🇸 +1' },
];

/** Field look without the width/margin of inputCls, for side-by-side fields. */
const fieldBase = 'rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none';

export function OtpSignIn({ next = '', askName = false }: { next?: string; askName?: boolean }) {
  const [method, setMethod] = useState<OtpMethod>('phone');
  const [step, setStep] = useState<'enter' | 'code'>('enter');
  const [needName, setNeedName] = useState(askName);
  const [error, setError] = useState<string>();
  const [devCode, setDevCode] = useState<string>();
  const [resendIn, setResendIn] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const formik = useFormik({
    initialValues: { name: '', country: '+91', phone: '', email: '', code: '' },
    // Which fields are checked depends on the step: contact details first, then the 6-digit code.
    validationSchema: step === 'enter' ? otpEnterSchema(method, askName) : otpCodeSchema(needName),
    onSubmit: () => { if (step === 'enter') send(); else verify(); },
  });
  const { name, country, phone, email, code } = formik.values;
  const setCode = (v: string) => formik.setFieldValue('code', v);

  const e164 = `${country}${phone.replace(/\D/g, '').replace(/^0+/, '')}`;
  const destination = method === 'phone' ? e164 : email.trim().toLowerCase();

  function reset(to: OtpMethod = method) {
    setMethod(to); setStep('enter'); setCode(''); formik.setTouched({}); formik.setErrors({}); setError(undefined); setDevCode(undefined); setResendIn(0);
    setNeedName(askName);
  }

  function apply(r: OtpResult | undefined) {
    if (!r) return; // redirected
    if (r.needName) { setNeedName(true); setError(undefined); return; }
    if (r.error) setError(r.error);
    if (r.resendIn) setResendIn(r.resendIn);
  }

  function send() {
    setError(undefined);
    if (method === 'phone' && !/^\+[1-9]\d{7,14}$/.test(e164)) return formik.setFieldError('phone', 'Enter a valid mobile number.');
    start(async () => {
      const r = await sendCode(method, destination);
      if (r.sent) { setCode(''); formik.setTouched({}); setStep('code'); setDevCode(r.devCode); setResendIn(r.resendIn ?? 60); } else apply(r);
    });
  }

  function verify() {
    setError(undefined);
    start(async () => apply(await verifyCode(method, destination, code, needName ? name.trim() : undefined, next)));
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-fundo p-1" role="tablist" aria-label="Sign-in method">
        {(['phone', 'email'] as const).map((m) => {
          const I = m === 'phone' ? Smartphone : Mail;
          return (
            <button key={m} type="button" role="tab" aria-selected={method === m} onClick={() => reset(m)}
              className={cx('flex h-10 items-center justify-center gap-2 rounded-full text-sm font-semibold', method === m ? 'bg-surface text-ink-900 shadow-sm' : 'text-ink-600 hover:text-ink-900')}>
              <I size={16} aria-hidden /> {m === 'phone' ? 'Phone' : 'Email'}
            </button>
          );
        })}
      </div>

      <FormikProvider value={formik}>
      <Form className="space-y-5" noValidate>
        {(askName || needName) && (
          <TextField name="name" id="otp-name" label="Full name" autoComplete="name" maxLength={100} hint={!askName ? 'New here: we’ll create your account.' : undefined} />
        )}

        {step === 'enter' ? (
          method === 'phone' ? (
            <PhoneField />
          ) : (
            <TextField name="email" id="otp-email" label="Email" type="email" autoComplete="email" placeholder="you@example.com" />
          )
        ) : (
          <>
            <p className="text-sm text-ink-600">
              We sent a 6-digit code to <span className="font-semibold text-ink-900">{destination}</span>.{' '}
              <button type="button" onClick={() => reset()} className="font-semibold text-ink-900 underline underline-offset-4">Change</button>
            </p>
            <TextField name="code" id="otp-code" label="Code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputClassName="text-center font-ui text-2xl tracking-[0.5em] tabular" />
            {devCode && <p className="rounded-xl bg-primary-100 px-3.5 py-2.5 text-sm text-ink-900">Development mode: your code is <strong className="tabular">{devCode}</strong></p>}
          </>
        )}

        <FormMessage error={error} />
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? 'Please wait…' : step === 'enter' ? 'Send code' : needName && !askName ? 'Create account' : 'Verify and continue'}
        </Button>
        {step === 'code' && (
          <p className="text-center text-sm text-ink-600">
            {resendIn > 0 ? <>Resend code in <span className="tabular">{resendIn}s</span></> : (
              <button type="button" onClick={send} disabled={pending} className="font-semibold text-ink-900 underline underline-offset-4">Resend code</button>
            )}
          </p>
        )}
      </Form>
      </FormikProvider>
    </div>
  );
}

/** Country code + national number; validated as one field ("phone"). */
function PhoneField() {
  const error = useFieldError('phone');
  return (
    <Field id="otp-phone" label="Mobile number" error={error}>
      <div className="mt-1.5 flex gap-2">
        <label htmlFor="otp-country" className="sr-only">Country code</label>
        <FormikSelect />
        <FormikPhone invalid={!!error} />
      </div>
    </Field>
  );
}
function FormikSelect() {
  const [field] = useField('country');
  return (
    <select id="otp-country" {...field} className={cx(fieldBase, 'w-[7.5rem] shrink-0 pr-8')}>
      {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
    </select>
  );
}
function FormikPhone({ invalid }: { invalid: boolean }) {
  const [field] = useField('phone');
  return (
    <input id="otp-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" {...field}
      aria-invalid={invalid} aria-describedby={invalid ? 'otp-phone-error' : undefined} className={cx(fieldBase, 'min-w-0 flex-1 aria-[invalid=true]:border-danger')} />
  );
}
