'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { Mail, Smartphone } from 'lucide-react';
import { RecaptchaVerifier, signInWithPhoneNumber, signOut, type ConfirmationResult } from 'firebase/auth';
import { firebaseSignIn, sendEmailCode, verifyEmailCode, type OtpResult } from '@/app/actions/auth';
import { firebaseAuth, isFirebaseWebConfigured } from '@/lib/firebase-client';
import { FormikProvider, Form, useField, useFormik } from 'formik';
import { Button, cx } from '@/components/ui';
import { Field, FormMessage } from '@/components/ui/form';
import { TextField, useFieldError } from '@/components/ui/formik-fields';
import { otpCodeSchema, otpEnterSchema } from '@/lib/forms/schemas';

const CODE_LENGTH = 6;
type Method = 'phone' | 'email';
/** `digits`: how long a mobile number is without the country code. */
const COUNTRIES = [
  { code: '+91', label: '🇮🇳 +91', digits: [10] }, { code: '+94', label: '🇱🇰 +94', digits: [9] }, { code: '+65', label: '🇸🇬 +65', digits: [8] },
  { code: '+60', label: '🇲🇾 +60', digits: [9, 10] }, { code: '+971', label: '🇦🇪 +971', digits: [9] }, { code: '+44', label: '🇬🇧 +44', digits: [10] }, { code: '+1', label: '🇺🇸 +1', digits: [10] },
];

const FIREBASE_ERRORS: Record<string, string> = {
  'auth/invalid-phone-number': 'That phone number doesn’t look right.',
  'auth/missing-phone-number': 'Enter your phone number.',
  'auth/too-many-requests': 'Too many attempts. Please wait a while and try again.',
  'auth/quota-exceeded': 'SMS limit reached for now. Please try email instead.',
  'auth/invalid-verification-code': 'That code is incorrect.',
  'auth/code-expired': 'That code has expired. Request a new one.',
  'auth/invalid-app-credential': 'Security check failed. Please try again, or use email instead.', // also what Firebase answers on localhost: use http://127.0.0.1:3000
  'auth/captcha-check-failed': 'Security check failed. Please try again.',
  'auth/operation-not-allowed': 'We can’t send codes to this country yet. Please use email instead.', // phone provider off, or the country isn't in the SMS region policy
  'auth/billing-not-enabled': 'Phone sign-in isn’t available right now. Please use email instead.', // the Firebase project needs the Blaze plan
  'auth/network-request-failed': 'Network error. Check your connection.',
};
/** Field look without the width/margin of inputCls, for side-by-side fields. */
const fieldBase = 'rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-400 focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none';

const fbMessage = (e: unknown) => FIREBASE_ERRORS[(e as { code?: string })?.code ?? ''] ?? 'Something went wrong. Please try again.';

export function OtpSignIn({ next = '', askName = false }: { next?: string; askName?: boolean }) {
  const [method, setMethod] = useState<Method>(isFirebaseWebConfigured ? 'phone' : 'email');
  const [step, setStep] = useState<'enter' | 'code'>('enter');
  const [needName, setNeedName] = useState(askName);
  const [error, setError] = useState<string>();
  const [devCode, setDevCode] = useState<string>();
  const [undelivered, setUndelivered] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [pending, start] = useTransition();

  const confirmation = useRef<ConfirmationResult | null>(null);
  const idToken = useRef<string | null>(null);
  const verifier = useRef<RecaptchaVerifier | null>(null);
  const captchaBox = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  useEffect(() => () => verifier.current?.clear(), []);

  const formik = useFormik({
    initialValues: { name: '', country: '+91', phone: '', email: '', code: '' },
    // Which fields are checked depends on the step: contact details first, then the 6-digit code.
    validationSchema: step === 'enter' ? otpEnterSchema(method, askName) : otpCodeSchema(needName, !phoneVerified),
    onSubmit: () => { if (step === 'enter') send(); else verify(); },
  });
  const { name, country, phone, email, code } = formik.values;
  /** Empties the code boxes without flagging them as missing. */
  const clearCode = () => { formik.setFieldValue('code', '', false); formik.setTouched({}, false); formik.setErrors({}); };

  const national = phone.replace(/\D/g, '').replace(/^0+/, '');
  const e164 = `${country}${national}`;
  const destination = method === 'phone' ? e164 : email.trim().toLowerCase();

  function reset(to: Method = method) {
    setMethod(to); setStep('enter'); clearCode(); setError(undefined); setDevCode(undefined); setUndelivered(false); setResendIn(0);
    setNeedName(askName); setPhoneVerified(false); confirmation.current = null; idToken.current = null;
  }

  function apply(r: OtpResult | undefined) {
    if (!r) return; // redirected
    if (r.needName) { setNeedName(true); setError(undefined); return; }
    if (r.error) setError(r.error);
    if (r.resendIn) setResendIn(r.resendIn);
  }

  function getVerifier() {
    if (!verifier.current) {
      const el = document.createElement('div');
      captchaBox.current!.replaceChildren(el);
      verifier.current = new RecaptchaVerifier(firebaseAuth(), el, { size: 'invisible' });
    }
    return verifier.current;
  }

  function send() {
    setError(undefined);
    if (method === 'email') {
      start(async () => {
        const r = await sendEmailCode(destination);
        if (r.sent) { clearCode(); setStep('code'); setDevCode(r.devCode); setUndelivered(r.delivered === false); setResendIn(r.resendIn ?? 60); }
        // Asked again too soon (Change, or a page reload): enter the code that was just sent instead of being stuck.
        else if (r.alreadySent && step === 'enter') { clearCode(); setStep('code'); setResendIn(r.resendIn ?? 60); }
        else apply(r);
      });
      return;
    }
    const { digits } = COUNTRIES.find((c) => c.code === country)!;
    if (!digits.includes(national.length)) return formik.setFieldError('phone', `Enter a ${digits.join(' or ')}-digit mobile number.`);
    start(async () => {
      try {
        confirmation.current = await signInWithPhoneNumber(firebaseAuth(), e164, getVerifier());
        clearCode(); setStep('code'); setResendIn(60);
      } catch (e) {
        verifier.current?.clear(); verifier.current = null; // a fresh reCAPTCHA for the next try
        console.warn('Phone code not sent:', (e as { code?: string })?.code ?? e);
        setError(fbMessage(e));
      }
    });
  }

  function verify() {
    setError(undefined);
    const n = needName ? name.trim() : undefined;
    start(async () => {
      if (method === 'email') return apply(await verifyEmailCode(destination, code, n, next));
      try {
        if (!idToken.current) {
          const cred = await confirmation.current!.confirm(code);
          idToken.current = await cred.user.getIdToken();
          setPhoneVerified(true);
          await signOut(firebaseAuth()); // the backend issues the real session
        }
      } catch (e) {
        return setError(fbMessage(e));
      }
      apply(await firebaseSignIn(idToken.current, n, next));
    });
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

      {method === 'phone' && !isFirebaseWebConfigured ? (
        <FormMessage error="Phone sign-in isn’t set up yet (Firebase keys missing). Use email for now." />
      ) : (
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
                {undelivered ? 'The message could not be delivered to' : 'We sent a 6-digit code to'} <span className="font-semibold text-ink-900">{destination}</span>.{' '}
                <button type="button" onClick={() => reset()} className="font-semibold text-ink-900 underline underline-offset-4">Change</button>
              </p>
              {!phoneVerified && <CodeBoxes />}
              {devCode && <p className="rounded-xl bg-primary-100 px-3.5 py-2.5 text-sm text-ink-900">Development mode: your code is <strong className="tabular">{devCode}</strong>{undelivered && '. The API log shows why delivery failed.'}</p>}
            </>
          )}

          <FormMessage error={error} />
          <Button type="submit" disabled={pending || (step === 'code' && !phoneVerified && code.length < CODE_LENGTH)} className="w-full">
            {pending ? 'Please wait…' : step === 'enter' ? 'Send code' : needName && !askName ? 'Create account' : 'Verify and continue'}
          </Button>
          {step === 'code' && !phoneVerified && (
            <p className="text-center text-sm text-ink-600">
              {resendIn > 0 ? <>Resend code in <span className="tabular">{resendIn}s</span></> : (
                <button type="button" onClick={send} disabled={pending} className="font-semibold text-ink-900 underline underline-offset-4">Resend code</button>
              )}
            </p>
          )}
        </Form>
        </FormikProvider>
      )}
      <div ref={captchaBox} />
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

/** One box per digit. Pasting or autofilling the whole code fills every box. */
function CodeBoxes() {
  const [{ value: code }, { error, touched }, { setValue }] = useField<string>('code');
  const boxes = useRef<(HTMLInputElement | null)[]>([]);
  const shown = touched ? error : undefined;

  function change(index: number, raw: string) {
    let typed = raw.replace(/\D/g, '');
    const at = Math.min(index, code.length); // digits stay in order, without gaps
    if (!typed) {
      if (!raw) setValue(code.slice(0, index) + code.slice(index + 1));
      return;
    }
    if (typed.length >= CODE_LENGTH) {
      setValue(typed.slice(0, CODE_LENGTH));
      boxes.current[CODE_LENGTH - 1]?.focus();
      return;
    }
    // Typing in a filled box replaces its digit.
    if (typed.length === 2 && code[index]) typed = typed[0] === code[index] ? typed[1]! : typed[0]!;
    setValue((code.slice(0, at) + typed + code.slice(at + typed.length)).slice(0, CODE_LENGTH));
    boxes.current[Math.min(at + typed.length, CODE_LENGTH - 1)]?.focus();
  }

  return (
    <Field id="otp-code" label="Enter the 6-digit code" error={shown}>
      <div className="mt-1.5 flex justify-center gap-1.5 sm:gap-2">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <input key={i} ref={(el) => { boxes.current[i] = el; }} id={i === 0 ? 'otp-code' : `otp-code-${i + 1}`}
            type="text" inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} autoFocus={i === 0}
            aria-label={`Digit ${i + 1} of ${CODE_LENGTH}`} aria-invalid={!!shown} aria-describedby={shown ? 'otp-code-error' : undefined}
            value={code[i] ?? ''} onFocus={(e) => e.target.select()} onChange={(e) => change(i, e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Backspace' && !code[i] && i > 0) boxes.current[i - 1]?.focus(); }}
            className="h-14 w-full min-w-0 max-w-12 rounded-xl border border-line bg-surface text-center font-ui text-2xl text-ink-900 tabular focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none aria-[invalid=true]:border-danger" />
        ))}
      </div>
    </Field>
  );
}
