import crypto from 'node:crypto';
import jwt, { type SignOptions } from 'jsonwebtoken';
import { env } from '../../config/environment.js';
import type { AuthContext } from '../../types.js';

type AccessClaims = Omit<AuthContext, 'userId' | 'tenantId' | 'sessionId'> & { sub: string; tid: string; sid: string };

export function signAccessToken(ctx: AuthContext): string {
  const claims: AccessClaims = {
    sub: ctx.userId,
    tid: ctx.tenantId,
    sid: ctx.sessionId,
    userType: ctx.userType,
    roles: ctx.roles,
    permissions: ctx.permissions,
    mfa: ctx.mfa,
  };
  return jwt.sign(claims, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_TTL as SignOptions['expiresIn'],
    issuer: 'astrodrivetalks',
  });
}

export function verifyAccessToken(token: string): AuthContext {
  const c = jwt.verify(token, env.JWT_ACCESS_SECRET, { issuer: 'astrodrivetalks' }) as AccessClaims;
  return {
    userId: c.sub,
    tenantId: c.tid,
    sessionId: c.sid,
    userType: c.userType,
    roles: c.roles ?? [],
    permissions: c.permissions ?? [],
    mfa: c.mfa === true,
  };
}

export const generateRefreshToken = () => crypto.randomBytes(48).toString('base64url');
export const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
