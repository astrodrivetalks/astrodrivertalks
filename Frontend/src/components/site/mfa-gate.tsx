'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { Form, FormikProvider, useFormik } from 'formik';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy } from 'lucide-react';
import { setMfaHandler, verifyMfaCode, type MfaRequest } from '@/app/actions/auth';
import { mfaCodeSchema, recoveryCodeSchema } from '@/lib/forms/schemas';
import { Alert, Button } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { TextField } from '@/components/ui/formik-fields';

/**
 * Wraps the sign-in options. When any of them (password, code, Google) is accepted for an account with admin
 * access, the API asks for an authenticator code instead of signing in, and this shows that step.
 */
export function MfaGate({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<MfaRequest | null>(null);
  useEffect(() => { setMfaHandler(setRequest); return () => setMfaHandler(null); }, []);
  if (!request) return <>{children}</>;
  return <MfaStep key={request.challengeToken} request={request} onCancel={() => setRequest(null)} />;
}

const linkBtn = 'font-semibold text-ink-900 underline underline-offset-4';

function MfaStep({ request, onCancel }: { request: MfaRequest; onCancel: () => void }) {
  const setup = request.status === 'setup';
  const [recovery, setRecovery] = useState(false);
  const [error, setError] = useState<string>();
  const [expired, setExpired] = useState(false);
  const [done, setDone] = useState<{ recoveryCodes: string[]; finish: () => void }>();

  const formik = useFormik({
    initialValues: { code: '' },
    validationSchema: recovery ? recoveryCodeSchema : mfaCodeSchema,
    onSubmit: async ({ code }, helpers) => {
      setError(undefined);
      const r = await verifyMfaCode(request, code);
      if (r.error) { setError(r.error); setExpired(!!r.expired); helpers.resetForm(); return; }
      if (r.recoveryCodes && r.finish) setDone({ recoveryCodes: r.recoveryCodes, finish: r.finish });
    },
  });

  if (done) return <RecoveryCodes codes={done.recoveryCodes} onDone={done.finish} />;

  const switchTo = (toRecovery: boolean) => { setRecovery(toRecovery); setError(undefined); formik.resetForm(); };
  return (
    <FormikProvider value={formik}>
      <Form className="space-y-5" noValidate>
        <div>
          <h2 className="font-ui text-lg font-semibold text-ink-900">{setup ? 'Set up Google Authenticator' : recovery ? 'Use a recovery code' : 'Enter your authenticator code'}</h2>
          <p className="mt-1 text-sm text-ink-600">
            {setup ? 'Staff and admin accounts need a second step to sign in. You only set this up once.'
              : recovery ? 'Enter one of the codes you saved when you set up the app. Each works once.'
                : 'Open Google Authenticator and enter the 6-digit code for Astro Drive Talks.'}
          </p>
        </div>
        {setup && <SetupSteps request={request} />}
        {recovery
          ? <TextField key="recovery" name="code" id="mfa-recovery" label="Recovery code" autoComplete="off" autoFocus placeholder="XXXXX-XXXXX" maxLength={11} inputClassName="text-center font-mono text-lg uppercase" />
          : (
            <TextField key="code" name="code" id="mfa-code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" autoFocus={!setup} maxLength={6}
              onChange={(e) => formik.setFieldValue('code', e.target.value.replace(/\D/g, '').slice(0, 6))}
              inputClassName="text-center font-ui text-2xl tracking-[0.5em] tabular" />
          )}
        <FormMessage error={error} />
        {expired
          ? <Button type="button" onClick={onCancel} className="w-full">Sign in again</Button>
          : <Button type="submit" disabled={formik.isSubmitting} className="w-full">{formik.isSubmitting ? 'Checking…' : setup ? 'Turn on and sign in' : 'Verify and sign in'}</Button>}
        {!expired && (
          <div className="flex justify-between gap-4 text-sm">
            <button type="button" onClick={onCancel} className={linkBtn}>Back</button>
            {!setup && <button type="button" onClick={() => switchTo(!recovery)} className={linkBtn}>{recovery ? 'Use the app instead' : 'Lost your phone?'}</button>}
          </div>
        )}
      </Form>
    </FormikProvider>
  );
}

function SetupSteps({ request }: { request: MfaRequest }) {
  const key = request.secret?.match(/.{1,4}/g)?.join(' ');
  return (
    <ol className="list-decimal space-y-4 pl-5 text-sm text-ink-800">
      <li>Install <strong>Google Authenticator</strong> on your phone.</li>
      <li>
        In the app, tap <strong>+</strong>, then <strong>Scan a QR code</strong>.
        {request.otpauthUrl && <div className="mt-3 w-fit rounded-2xl border border-line bg-white p-3"><QRCodeSVG value={request.otpauthUrl} size={176} marginSize={2} title="QR code for Google Authenticator" /></div>}
        <p className="mt-3 text-ink-600">Can’t scan? Choose “Enter a setup key” and type:</p>
        <p className="mt-1 font-mono break-words text-ink-900">{key}</p>
      </li>
      <li>Enter the 6-digit code the app shows.</li>
    </ol>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () => navigator.clipboard.writeText(codes.join('\n')).then(() => setCopied(true), () => undefined);
  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-ui text-lg font-semibold text-ink-900">Save your recovery codes</h2>
        <p className="mt-1 text-sm text-ink-600">If you lose your phone, each code signs you in once. Keep them somewhere safe.</p>
      </div>
      <Alert>These codes won’t be shown again.</Alert>
      <ul className="grid grid-cols-2 gap-2 rounded-xl border border-line bg-fundo p-4 text-center font-mono text-sm text-ink-900">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <Button type="button" variant="outline" onClick={copy} className="w-full">{copied ? <><Check size={16} aria-hidden /> Copied</> : <><Copy size={16} aria-hidden /> Copy codes</>}</Button>
      <Button type="button" onClick={onDone} className="w-full">I’ve saved them, continue</Button>
    </div>
  );
}
