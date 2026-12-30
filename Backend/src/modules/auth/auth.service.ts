import argon2 from 'argon2';
import type { Types } from 'mongoose';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { UserModel } from '../users/user.model.js';
import { nextCode } from '../users/counter.model.js';
import { RoleModel } from '../roles/role.model.js';
import { limitToAccount, rolePermissions } from '../roles/permission-catalog.js';
import { SessionModel } from './session.model.js';
import { generateRefreshToken, hashToken, signAccessToken } from './token.service.js';
import { AppError } from '../../shared/errors/AppError.js';
import { hasAdminAccess } from '../../shared/middleware/requireAdmin.js';
import { env } from '../../config/environment.js';
import type { LoginInput, RegisterInput } from './auth.validation.js';

export type ClientMeta = { ip?: string; userAgent?: string; platform: 'web' | 'android' | 'ios' | 'admin' | 'api' };

/**
 * Customers and astrologers always keep their built-in app role (wallet, bookings, support …) unless a customer-app
 * role is assigned to them, so giving them an admin-panel role adds admin access instead of replacing their app access.
 */
const DEFAULT_ROLE: Record<string, string> = { customer: 'CUSTOMER', astrologer: 'ASTROLOGER' };

export async function resolveRoles(user: { tenantId: Types.ObjectId; userType: string; roleIds: Types.ObjectId[] }) {
  const fields = { code: 1, app: 1, permissionCodes: 1 };
  const roles = await RoleModel.find({ _id: { $in: user.roleIds } }, fields).lean();
  const hasAppRole = roles.some((r) => r.app === 'app' || ['CUSTOMER', 'ASTROLOGER'].includes(r.code));
  if (!hasAppRole && DEFAULT_ROLE[user.userType]) roles.push(...await RoleModel.find({ tenantId: user.tenantId, code: DEFAULT_ROLE[user.userType] }, fields).lean());
  return {
    roles: roles.map((r) => r.code),
    permissions: limitToAccount([...new Set(roles.flatMap((r) => rolePermissions(r)))].sort(), user.userType),
  };
}

export async function issueTokens(
  user: { _id: Types.ObjectId; tenantId: Types.ObjectId; userType: string; roleIds: Types.ObjectId[] },
  meta: ClientMeta,
  { mfa = false } = {},
) {
  const refreshToken = generateRefreshToken();
  const session = await SessionModel.create({
    tenantId: user.tenantId,
    userId: user._id,
    refreshTokenHash: hashToken(refreshToken),
    ip: meta.ip,
    userAgent: meta.userAgent,
    platform: meta.platform,
    mfaAt: mfa ? new Date() : undefined,
    expiresAt: new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 86_400_000),
  });
  const { roles, permissions } = await resolveRoles(user);
  const accessToken = signAccessToken({
    userId: String(user._id),
    tenantId: String(user.tenantId),
    sessionId: String(session._id),
    userType: user.userType,
    roles,
    permissions,
    mfa,
  });
  return { accessToken, refreshToken, expiresIn: env.JWT_ACCESS_TTL };
}

export async function register(tenantId: Types.ObjectId, input: RegisterInput, meta: ClientMeta) {
  const or = [
    ...(input.email ? [{ email: input.email }] : []),
    ...(input.mobile ? [{ mobile: input.mobile }] : []),
  ];
  if (await UserModel.exists({ tenantId, $or: or })) {
    throw AppError.conflict('An account with this email or mobile already exists');
  }

  const customerRole = await RoleModel.findOne({ tenantId, code: 'CUSTOMER' }, { _id: 1 }).lean();
  const user = await UserModel.create({
    tenantId,
    userCode: await nextCode(tenantId, 'user', 'USR'),
    name: input.name,
    email: input.email,
    mobile: input.mobile,
    passwordHash: await argon2.hash(input.password, { type: argon2.argon2id }),
    authProvider: input.email ? 'email' : 'mobile',
    userType: 'customer',
    roleIds: customerRole ? [customerRole._id] : [],
    ...(input.language ? { 'preferences.language': input.language } : {}),
  });

  return { user: user.toJSON(), tokens: await issueTokens(user, meta) };
}

/** Checks the password. The caller finishes the sign-in with completeSignIn (mfa.service.ts). */
export async function login(tenantId: Types.ObjectId, input: LoginInput) {
  const identifier = input.identifier.toLowerCase();
  const query = identifier.startsWith('+') ? { mobile: identifier } : { email: identifier };
  const user = await UserModel.findOne({ tenantId, ...query }).select('+passwordHash');

  // Same message for unknown user and wrong password to avoid account enumeration.
  const invalid = AppError.unauthorized('Invalid credentials');
  if (!user?.passwordHash) throw invalid;
  if (!(await argon2.verify(user.passwordHash, input.password))) throw invalid;
  if (user.status !== 'active') throw AppError.forbidden('Account is not active');

  user.lastLoginAt = new Date();
  await user.save();
  return user;
}

/** Rotates the refresh token: the old session is revoked and a new one issued. */
export async function refresh(tenantId: Types.ObjectId, refreshToken: string, meta: ClientMeta) {
  const session = await SessionModel.findOneAndUpdate(
    { tenantId, refreshTokenHash: hashToken(refreshToken), revokedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { revokedAt: new Date(), lastUsedAt: new Date() } },
  );
  if (!session) throw AppError.unauthorized('Invalid or expired refresh token');

  const user = await UserModel.findOne({ _id: session.userId, tenantId });
  if (!user || user.status !== 'active') throw AppError.unauthorized('Account is not active');
  // Sessions from before MFA, or from before the account was given admin access, have to sign in again.
  const { permissions } = await resolveRoles(user);
  if (env.GAUTHENTICATOR && !session.mfaAt && hasAdminAccess({ userType: user.userType, permissions })) throw AppError.unauthorized('Please sign in again with your authenticator code');
  return issueTokens(user, { ...meta, platform: session.platform ?? meta.platform }, { mfa: !!session.mfaAt });
}

/**
 * An astrologer is online from sign-in to sign-out, and can switch it off in between for a break. Renewing a session
 * doesn't call this, so it never ends a break. Only an approved profile can be online.
 */
export async function setOnline(tenantId: Types.ObjectId, userId: Types.ObjectId | string, isOnline: boolean) {
  await AstrologerModel.updateMany({ tenantId, userId, ...(isOnline ? { status: 'approved' } : {}) }, { $set: { isOnline } });
}

async function endSession(tenantId: Types.ObjectId, which: { _id: string } | { refreshTokenHash: string }) {
  const session = await SessionModel.findOneAndUpdate({ ...which, tenantId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  if (session) await setOnline(tenantId, session.userId, false);
}

export async function logout(tenantId: Types.ObjectId, sessionId: string) {
  await endSession(tenantId, { _id: sessionId });
}

/** Logout when only the refresh token is known (e.g. the access cookie already expired). */
export async function logoutByRefreshToken(tenantId: Types.ObjectId, refreshToken: string) {
  await endSession(tenantId, { refreshTokenHash: hashToken(refreshToken) });
}
