import nodemailer, { type Transporter } from 'nodemailer';
import { env, isProduction } from '../../config/environment.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../errors/AppError.js';

type Mail = { to: string; subject: string; text: string; html?: string };

let transport: Transporter | undefined;
/** SMTP is used when SMTP_URL is set, otherwise SendGrid. */
export const mailDelivery = () => (env.SMTP_URL ? 'smtp' : env.SENDGRID_API_KEY ? 'sendgrid' : 'log');

/** Splits "Name <address>" (or a bare address) into SendGrid's format. */
function parseFrom(from: string) {
  const m = /^\s*"?([^"<]*?)"?\s*<([^>]+)>\s*$/.exec(from);
  return m ? { email: m[2]!.trim(), ...(m[1] ? { name: m[1] } : {}) } : { email: from.trim() };
}

async function sendWithSendGrid({ to, subject, text, html }: Mail) {
  const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.SENDGRID_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      personalizations: [{ to: [{ email: to }] }],
      from: parseFrom(env.MAIL_FROM),
      subject,
      content: [{ type: 'text/plain', value: text }, ...(html ? [{ type: 'text/html', value: html }] : [])],
      tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } },
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (res.ok) return;
  const body = (await res.json().catch(() => ({}))) as { errors?: { message?: string }[] };
  throw new Error(`SendGrid ${res.status}: ${body.errors?.map((e) => e.message).join('; ') ?? 'unknown error'}`);
}

export async function sendMail(msg: Mail) {
  const delivery = mailDelivery();
  if (delivery === 'log') {
    if (isProduction) throw new AppError(503, 'MAIL_NOT_CONFIGURED', 'Email delivery is not configured');
    logger.warn('SENDGRID_API_KEY and SMTP_URL not set: email not sent (development)');
    return;
  }
  try {
    if (delivery === 'sendgrid') return await sendWithSendGrid(msg);
    transport ??= nodemailer.createTransport(env.SMTP_URL);
    await transport.sendMail({ from: env.MAIL_FROM, ...msg });
  } catch (err) {
    logger.error({ err: (err as Error).message, delivery }, 'Email could not be sent');
    throw new AppError(502, 'MAIL_FAILED', 'We could not send the email. Please try again in a moment.');
  }
}
