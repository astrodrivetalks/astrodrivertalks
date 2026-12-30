import type { Types } from 'mongoose';
import { env } from '../../config/environment.js';
import { AppError } from '../../shared/errors/AppError.js';
import { hasAdminAccess } from '../../shared/middleware/requireAdmin.js';
import { UserModel } from '../users/user.model.js';
import { issueTokens, resolveRoles, setOnline, type ClientMeta } from './auth.service.js';
import { MfaChallengeModel } from './mfa.model.js';
import { SessionModel } from './session.model.js';
import { generateRefreshToken, hashToken } from './token.service.js';
import { decryptSecret, encryptSecret, hashRecoveryCode, matchStep, newRecoveryCode, newSecret, otpauthUrl } from './totp.js';

const ISSUER = 'Astro Drive Talks';
const CHALLENGE_MINUTES = 10;
const MAX_ATTEMPTS = 5; // per challenge
const MAX_FAILURES = 10; // per user in FAILURE_WINDOW_MS, across challenges
const FAILURE_WINDOW_MS = 15 * 60_000;
const RECOVERY_CODES = 8;

type SignInUser = {
  _id: Types.ObjectId; tenantId: Types.ObjectId; userType: string; roleIds: Types.ObjectId[];
  mfaEnabledAt?: Date | null; email?: string | null; mobile?: string | null; userCode: string; toJSON: () => unknown;
};
export type MfaStep = { status: 'verify' | 'setup'; challengeToken: string; secret?: string; otpauthUrl?: string };

/**
 * Last step of every sign-in (password, email code, phone, Google). Accounts that can open the admin panel get a
 * challenge for their authenticator app instead of tokens; everyone else is signed in. With GAUTHENTICATOR=false
 * nobody gets a challenge, even if they set up an authenticator before.
 */
export async function completeSignIn(user: SignInUser, meta: ClientMeta, extra: { isNew?: boolean } = {}) {
  const { permissions } = await resolveRoles(user);
  if (!env.GAUTHENTICATOR || !hasAdminAccess({ userType: user.userType, permissions })) {
    const tokens = await issueTokens(user, meta);
    await setOnline(user.tenantId, user._id, true);
    return { user: user.toJSON(), tokens, ...extra };
  }

  const challengeToken = generateRefreshToken();
  const secret = user.mfaEnabledAt ? undefined : newSecret();
  await MfaChallengeModel.create({
    tenantId: user.tenantId, userId: user._id, tokenHash: hashToken(challengeToken), ip: meta.ip,
    setupSecret: secret && encryptSecret(secret), expiresAt: new Date(Date.now() + CHALLENGE_MINUTES * 60_000),
  });
  const mfa: MfaStep = secret
    ? { status: 'setup', challengeToken, secret, otpauthUrl: otpauthUrl(secret, user.email ?? user.mobile ?? user.userCode, ISSUER) }
    : { status: 'verify', challengeToken };
  return { mfa };
}

function readSecret(stored: string) {
  try { return decryptSecret(stored); } catch {
    // The encryption key changed since this authenticator was set up.
    throw new AppError(409, 'MFA_UNREADABLE', 'Your authenticator needs to be set up again. Ask a Super Admin to reset it.');
  }
}

/** Checks the authenticator (or recovery) code and signs the user in. The first correct code turns MFA on. */
export async function verifyMfa(tenantId: Types.ObjectId, challengeToken: string, code: string, meta: ClientMeta, onUser: (name: string) => void) {
  const expired = new AppError(400, 'MFA_EXPIRED', 'This step has expired. Please sign in again.');
  // The attempt is counted before the code is checked, so parallel guesses can't get past the limit.
  const challenge = await MfaChallengeModel.findOneAndUpdate(
    { tenantId, tokenHash: hashToken(challengeToken), consumedAt: null, expiresAt: { $gt: new Date() }, attempts: { $lt: MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  );
  if (!challenge) throw expired;
  const [failures] = await MfaChallengeModel.aggregate<{ n: number }>([
    { $match: { userId: challenge.userId, consumedAt: null, createdAt: { $gt: new Date(Date.now() - FAILURE_WINDOW_MS) } } },
    { $group: { _id: null, n: { $sum: '$attempts' } } },
  ]);
  if ((failures?.n ?? 0) > MAX_FAILURES) throw new AppError(429, 'MFA_LOCKED', 'Too many wrong codes. Please try again in 15 minutes.');

  const user = await UserModel.findOne({ _id: challenge.userId, tenantId, status: 'active' }).select('+mfaSecret');
  if (!user) throw expired;
  onUser(user.name);
  const invalid = AppError.unauthorized('That code is incorrect. Check the time on your phone and use the newest code.');

  let recoveryCodes: string[] | undefined;
  if (challenge.setupSecret) {
    const step = matchStep(readSecret(challenge.setupSecret), code);
    if (step === undefined) throw invalid;
    recoveryCodes = Array.from({ length: RECOVERY_CODES }, newRecoveryCode);
    const enabled = await UserModel.updateOne(
      { _id: user._id, mfaEnabledAt: null }, // another challenge may have finished the setup first
      { $set: { mfaSecret: challenge.setupSecret, mfaLastStep: step, mfaRecoveryHashes: recoveryCodes.map(hashRecoveryCode), mfaEnabledAt: new Date() } },
    );
    if (enabled.modifiedCount !== 1) throw expired;
  } else {
    if (!user.mfaSecret) throw expired; // MFA was reset meanwhile
    const step = matchStep(readSecret(user.mfaSecret), code);
    // Both updates are conditional, so neither kind of code can be used twice.
    const used = step !== undefined
      ? await UserModel.updateOne({ _id: user._id, mfaEnabledAt: { $ne: null }, mfaLastStep: { $lt: step } }, { $set: { mfaLastStep: step } })
      : await UserModel.updateOne({ _id: user._id, mfaRecoveryHashes: hashRecoveryCode(code) }, { $pull: { mfaRecoveryHashes: hashRecoveryCode(code) } });
    if (used.modifiedCount !== 1) throw invalid;
  }
  const consumed = await MfaChallengeModel.updateOne({ _id: challenge._id, consumedAt: null }, { $set: { consumedAt: new Date() } });
  if (consumed.modifiedCount !== 1) throw expired;
  const tokens = await issueTokens(user, meta, { mfa: true });
  await setOnline(tenantId, user._id, true);
  return { user: user.toJSON(), tokens, ...(recoveryCodes ? { recoveryCodes } : {}) };
}

/** For a lost phone: removes the authenticator and signs the user out everywhere. They set it up again at next sign-in. */
export async function resetMfa(tenantId: Types.ObjectId, userId: string) {
  const user = await UserModel.findOneAndUpdate(
    { _id: userId, tenantId },
    { $unset: { mfaSecret: 1, mfaLastStep: 1, mfaRecoveryHashes: 1, mfaEnabledAt: 1 } },
    { returnDocument: 'before' },
  ).lean();
  if (!user) throw AppError.notFound('User not found');
  await Promise.all([
    setOnline(tenantId, userId, false),
    SessionModel.updateMany({ tenantId, userId, revokedAt: null }, { $set: { revokedAt: new Date() } }),
    MfaChallengeModel.updateMany({ tenantId, userId, consumedAt: null }, { $set: { consumedAt: new Date() } }),
  ]);
  return user;
}
