import nodemailer, { type Transporter } from 'nodemailer';
import { env, isProduction } from '../../config/environment.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../errors/AppError.js';

let transport: Transporter | undefined;
export const isMailConfigured = () => Boolean(env.SMTP_URL);

export async function sendMail(msg: { to: string; subject: string; text: string; html?: string }) {
  if (!env.SMTP_URL) {
    if (isProduction) throw new AppError(503, 'MAIL_NOT_CONFIGURED', 'Email delivery is not configured');
    logger.warn({ to: msg.to, subject: msg.subject }, 'SMTP_URL not set: email not sent (development)');
    return;
  }
  transport ??= nodemailer.createTransport(env.SMTP_URL);
  await transport.sendMail({ from: env.MAIL_FROM, ...msg });
}
