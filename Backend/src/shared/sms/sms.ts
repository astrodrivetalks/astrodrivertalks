import { env, isProduction } from '../../config/environment.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../errors/AppError.js';

export const isSmsConfigured = () => Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_API_KEY_SID && env.TWILIO_API_KEY_SECRET && env.TWILIO_PHONE_NUMBER);

/** Twilio errors caused by the number that was entered, not by our setup: https://www.twilio.com/docs/api/errors */
const RECIPIENT_ERRORS: Record<number, string> = {
  21211: 'That phone number doesn’t look right.',
  21610: 'This number has opted out of our messages. Use email instead.',
  21614: 'That number can’t receive SMS. Use email instead.',
};

/** Sends a text message through Twilio. `to` is in E.164 format. */
export async function sendSms({ to, body }: { to: string; body: string }) {
  if (!isSmsConfigured()) {
    if (isProduction) throw new AppError(503, 'SMS_NOT_CONFIGURED', 'Phone sign-in is not available right now. Please use email instead.');
    logger.warn('TWILIO_* not set: SMS not sent (development)');
    return;
  }
  const failed = new AppError(502, 'SMS_FAILED', 'We could not send the SMS. Please try again or use email instead.');
  let res: Response;
  try {
    res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: 'POST',
      headers: { authorization: `Basic ${Buffer.from(`${env.TWILIO_API_KEY_SID}:${env.TWILIO_API_KEY_SECRET}`).toString('base64')}` },
      body: new URLSearchParams({ To: to, From: env.TWILIO_PHONE_NUMBER!, Body: body }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    logger.error({ err: (err as Error).message }, 'Twilio could not be reached');
    throw failed;
  }
  if (res.ok) return;
  const error = (await res.json().catch(() => ({}))) as { code?: number; message?: string };
  logger.error({ status: res.status, code: error.code, reason: error.message }, 'Twilio rejected the SMS');
  const recipientError = error.code ? RECIPIENT_ERRORS[error.code] : undefined;
  throw recipientError ? new AppError(400, 'SMS_REJECTED', recipientError) : failed;
}
