import crypto from 'node:crypto';
import type { Types } from 'mongoose';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { UserModel } from '../users/user.model.js';
import { nextCode } from '../users/counter.model.js';
import { RoleModel } from '../roles/role.model.js';
import { OtpChallengeModel } from './otp.model.js';
import type { ClientMeta } from './auth.service.js';
import { linkAstrologerProfile } from './astrologer-link.js';
import { completeSignIn } from './mfa.service.js';
import { AppError } from '../../shared/errors/AppError.js';
import { sendMail } from '../../shared/mail/mailer.js';
import { env } from '../../config/environment.js';
import { firebaseAuth, isFirebaseConfigured } from '../../config/firebase.js';
import { logger } from '../../config/logger.js';

const MAX_ATTEMPTS = 5;
const RESEND_SECONDS = 60;
const MAX_SENDS_PER_HOUR = 5;
// Only these account types may sign in with a code. Staff use their password or Google, plus their authenticator.
const OTP_USER_TYPES = ['customer', 'astrologer'];

const secret = () => env.OTP_HASH_SECRET ?? env.JWT_ACCESS_SECRET;
const hashCode = (challengeId: string, code: string) => crypto.createHmac('sha256', secret()).update(`${challengeId}:${code}`).digest('hex');
const sameHash = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const nameRequired = () => new AppError(404, 'NAME_REQUIRED', 'No account yet. Add your name to create one.');

/**
 * Accounts are found by email or mobile; the Firebase ID only records who last proved it, and is unique. When an admin
 * moves an email or mobile to another account the ID stays behind, so it is taken off that account first.
 */
const releaseFirebaseUid = (tenantId: Types.ObjectId, firebaseUid: string) =>
  UserModel.updateMany({ tenantId, firebaseUid }, { $unset: { firebaseUid: 1 } });

/** Finds the customer for a verified email/mobile, or creates one when a name is given. */
async function signInVerified(
  tenantId: Types.ObjectId,
  who: { email?: string; mobile?: string; firebaseUid?: string; google?: boolean },
  name: string | undefined,
  meta: ClientMeta,
) {
  const query = who.mobile ? { mobile: who.mobile } : { email: who.email };
  let user = await UserModel.findOne({ tenantId, ...query });
  if (!user) {
    if (!name) throw nameRequired();
    if (who.firebaseUid) await releaseFirebaseUid(tenantId, who.firebaseUid);
    const customerRole = await RoleModel.findOne({ tenantId, code: 'CUSTOMER' }, { _id: 1 }).lean();
    user = await UserModel.create({
      tenantId,
      userCode: await nextCode(tenantId, 'user', 'USR'),
      name,
      ...(who.email ? { email: who.email, isEmailVerified: true } : {}),
      ...(who.mobile ? { mobile: who.mobile, isMobileVerified: true } : {}),
      ...(who.firebaseUid ? { firebaseUid: who.firebaseUid } : {}),
      authProvider: who.google ? 'google' : who.mobile ? 'mobile' : 'email',
      userType: 'customer',
      roleIds: customerRole ? [customerRole._id] : [],
    });
    if (who.email) await linkAstrologerProfile(user, { wasVerified: true });
    return completeSignIn(user, meta, { isNew: true });
  }
  if (!OTP_USER_TYPES.includes(user.userType)) {
    if (!who.google) throw AppError.forbidden('Please sign in with your password');
    // Google replaces the password, never the authenticator: that has to be set up with the password first,
    // otherwise the Google account alone would be enough to get in.
    if (!env.GAUTHENTICATOR) throw new AppError(403, 'PASSWORD_REQUIRED', 'This is a staff account. Please sign in with your password.');
    if (!user.mfaEnabledAt) throw new AppError(403, 'PASSWORD_REQUIRED', 'This is a staff account. Sign in with your password once to set up Google Authenticator. After that you can use Google too.');
  }
  if (user.status !== 'active') throw AppError.forbidden('Account is not active');
  const wasVerified = user.isEmailVerified;
  if (who.mobile) user.isMobileVerified = true;
  if (who.email) user.isEmailVerified = true;
  if (who.firebaseUid && !user.firebaseUid) {
    await releaseFirebaseUid(tenantId, who.firebaseUid);
    user.firebaseUid = who.firebaseUid;
  }
  user.lastLoginAt = new Date();
  await user.save();
  if (who.email) await linkAstrologerProfile(user, { wasVerified });
  return completeSignIn(user, meta, { isNew: false });
}

// ---- Email OTP --------------------------------------------------------------

const codeEmailHtml = (code: string) => `
<div style="font-family:'Segoe UI',Arial,sans-serif;max-width:560px;margin:auto;background:#ffffff;border:1px solid #e8d5be;border-radius:14px;overflow:hidden">
  <div style="padding:20px 24px;border-bottom:2px solid #f5ede0"><h1 style="margin:0;color:#3a2a18;font-size:20px">Astro Drive Talks</h1></div>
  <div style="padding:32px 24px;text-align:center">
    <p style="margin:0 0 16px;font-size:15px;color:#3a2a18">Here is your sign-in code:</p>
    <div style="display:inline-block;background:#fef3c7;border:2px dashed #fbbf24;color:#b45309;font-size:32px;font-weight:800;letter-spacing:6px;padding:12px 24px;border-radius:12px;margin-bottom:24px">${code}</div>
    <p style="margin:0;font-size:13px;color:#8d7356">This code expires in ${env.OTP_TTL_MINUTES} minutes. Please do not share it with anyone.</p>
  </div>
  <div style="background:#faf5ee;padding:16px 24px;border-top:1px solid #efe0cc"><p style="margin:0;font-size:11px;color:#8d7356">If you didn't request it, you can ignore this email.</p></div>
</div>`;

export async function sendEmailOtp(tenantId: Types.ObjectId, email: string, ip?: string) {
  const since = new Date(Date.now() - 3600_000);
  const recent = await OtpChallengeModel.find({ tenantId, channel: 'email', destination: email, undelivered: { $ne: true }, createdAt: { $gt: since } }, { createdAt: 1 })
    .sort({ createdAt: -1 }).lean();
  const wait = recent[0] ? RESEND_SECONDS - Math.floor((Date.now() - recent[0].createdAt.getTime()) / 1000) : 0;
  if (wait > 0) throw new AppError(429, 'OTP_COOLDOWN', `Please wait ${wait} seconds before requesting another code`, { retryAfter: wait });
  if (recent.length >= MAX_SENDS_PER_HOUR) throw new AppError(429, 'OTP_LIMIT', 'Too many codes requested. Try again in an hour.');

  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  const challenge = new OtpChallengeModel({ tenantId, channel: 'email', destination: email, ip, codeHash: 'pending', expiresAt: new Date(Date.now() + env.OTP_TTL_MINUTES * 60_000) });
  challenge.codeHash = hashCode(String(challenge._id), code);
  await challenge.save();
  let delivered = true;
  try {
    await sendMail({
      to: email,
      subject: `${code} is your Astro Drive Talks code`,
      text: `Your sign-in code is ${code}. It expires in ${env.OTP_TTL_MINUTES} minutes. Please do not share it with anyone. If you didn't request it, ignore this email.`,
      html: codeEmailHtml(code),
    });
  } catch (err) {
    if (!env.OTP_DEV_ECHO) {
      await OtpChallengeModel.deleteOne({ _id: challenge._id }); // nothing arrived: no cooldown, and an earlier code still works
      throw err;
    }
    // With the dev echo on, the code is shown on screen, so sign-in can be tested without working delivery.
    delivered = false;
    await OtpChallengeModel.updateOne({ _id: challenge._id }, { $set: { undelivered: true } }); // no cooldown here either
  }
  // Older unused codes stop working once a new one is issued.
  await OtpChallengeModel.updateMany({ tenantId, channel: 'email', destination: email, _id: { $ne: challenge._id }, consumedAt: null }, { $set: { consumedAt: new Date() } });
  if (env.OTP_DEV_ECHO) logger.info({ email, code }, 'Email OTP (dev echo)');

  // Same response whether or not an account exists (no account enumeration).
  return { sent: true, expiresInSeconds: env.OTP_TTL_MINUTES * 60, resendInSeconds: delivered ? RESEND_SECONDS : 0, ...(env.OTP_DEV_ECHO ? { devCode: code, delivered } : {}) };
}

export async function verifyEmailOtp(tenantId: Types.ObjectId, email: string, code: string, name: string | undefined, meta: ClientMeta) {
  const invalid = new AppError(400, 'OTP_INVALID', 'That code is incorrect or has expired');
  const c = await OtpChallengeModel.findOne({ tenantId, channel: 'email', destination: email, consumedAt: null, expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 });
  if (!c) throw invalid;
  if (c.attempts >= MAX_ATTEMPTS) throw new AppError(429, 'OTP_LOCKED', 'Too many wrong attempts. Request a new code.');

  if (!sameHash(c.codeHash, hashCode(String(c._id), code))) {
    await OtpChallengeModel.updateOne({ _id: c._id }, { $inc: { attempts: 1 } });
    throw invalid;
  }
  // A correct code for an unknown email without a name: keep the code valid so the user can add a name.
  if (!name && !(await UserModel.exists({ tenantId, email }))) throw nameRequired();

  // Consume atomically so a code cannot be used twice.
  const consumed = await OtpChallengeModel.updateOne({ _id: c._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
  if (consumed.modifiedCount !== 1) throw invalid;
  return signInVerified(tenantId, { email }, name, meta);
}

// ---- Phone OTP and Google (Firebase) -------------------------------------------------

/** Names the wrong server setting (never its value) when a token failed because of our configuration, not the user. */
export function firebaseSetupProblem(err: unknown): string | undefined {
  const { code = '', message = '' } = err as { code?: string; message?: string };
  if (/incorrect "aud"/.test(message)) return 'FIREBASE_PROJECT_ID is not the project the website uses.';
  if (/parse private key/i.test(message)) return 'FIREBASE_PRIVATE_KEY is not a complete key.';
  if (code === 'app/invalid-credential' || code === 'auth/invalid-credential') return 'Firebase refused FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY.';
  if (code.startsWith('ERR_') || code === 'MODULE_NOT_FOUND') return `the Firebase library could not be loaded (${code}).`;
  if (code === 'auth/insufficient-permission') return 'the Firebase service account lacks permission.';
  return undefined;
}

export async function firebaseSignIn(tenantId: Types.ObjectId, idToken: string, name: string | undefined, meta: ClientMeta) {
  if (!isFirebaseConfigured()) throw new AppError(503, 'FIREBASE_NOT_CONFIGURED', 'Phone and Google sign-in are not configured');
  let decoded: DecodedIdToken;
  try {
    decoded = await (await firebaseAuth()).verifyIdToken(idToken, true);
  } catch (err) {
    const problem = firebaseSetupProblem(err);
    if (problem) {
      logger.error({ err: (err as Error).message }, 'Firebase settings are wrong');
      throw new AppError(503, 'FIREBASE_MISCONFIGURED', `Phone and Google sign-in are not set up correctly on the server: ${problem}`);
    }
    logger.info({ err: (err as Error).message }, 'Firebase token rejected');
    throw AppError.unauthorized('Verification failed or expired. Please try again.');
  }
  // Tokens older than 10 minutes are not accepted for sign-in.
  if (Date.now() / 1000 - decoded.auth_time > 600) throw AppError.unauthorized('Verification expired. Please try again.');
  const provider = decoded.firebase.sign_in_provider;
  if (provider === 'phone' && decoded.phone_number) {
    return signInVerified(tenantId, { mobile: decoded.phone_number, firebaseUid: decoded.uid }, name, meta);
  }
  if (provider === 'google.com' && decoded.email && decoded.email_verified) {
    const email = decoded.email.toLowerCase();
    const googleName = typeof decoded.name === 'string' ? decoded.name.trim().slice(0, 100) : '';
    return signInVerified(tenantId, { email, firebaseUid: decoded.uid, google: true }, name ?? (googleName || email.split('@')[0]), meta);
  }
  throw AppError.badRequest('Only phone and Google sign-in are supported here');
}
