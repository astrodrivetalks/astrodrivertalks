import type { RequestHandler } from 'express';
import type { Types } from 'mongoose';
import { verifyAccessToken } from './token.service.js';
import type { AuthContext } from '../../types.js';
import { env } from '../../config/environment.js';
import { AppError } from '../../shared/errors/AppError.js';
import { hasAdminAccess } from '../../shared/middleware/requireAdmin.js';
import { liveAccess } from './access.service.js';
import { ACCESS_COOKIE, isWebClient, readCookie } from './cookies.js';

/** Checks an access token for a tenant and returns the account with its current access. Also used by the session socket. */
export async function authorizeToken(tenantId: Types.ObjectId | undefined, token: string): Promise<AuthContext> {
  const expired = new AppError(401, 'TOKEN_EXPIRED', 'Invalid or expired access token');
  let auth: AuthContext;
  try { auth = verifyAccessToken(token); } catch { throw expired; }
  if (!tenantId || auth.tenantId !== String(tenantId)) throw AppError.forbidden('Token does not belong to this tenant');
  const access = await liveAccess(tenantId, auth.userId);
  if (!access) throw AppError.unauthorized('Account is not active');
  // Given admin access after signing in without the authenticator: the refresh asks for a new sign-in.
  if (env.GAUTHENTICATOR && !auth.mfa && hasAdminAccess(access)) throw expired;
  return { ...auth, ...access };
}

/** True when the account has at least one of the codes (super_admin has all). */
export const allows = (auth: AuthContext, ...codes: string[]) => auth.userType === 'super_admin' || codes.some((c) => auth.permissions.includes(c));

/**
 * Requires a valid access token whose tenant claim matches the resolved request tenant. The token comes from
 * `Authorization: Bearer` (mobile, scripts) or the httpOnly `adt_access` cookie (web, with `x-client: web`).
 * Roles and permissions are read live, so a role change or a suspension doesn't wait for the token to expire.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.header('authorization');
  let token: string | undefined;
  if (header?.startsWith('Bearer ')) token = header.slice(7);
  else {
    token = readCookie(req, ACCESS_COOKIE);
    if (token && !isWebClient(req)) return next(AppError.forbidden('Cookie sessions require the x-client: web header'));
  }
  if (!token) return next(AppError.unauthorized());
  try {
    req.auth = await authorizeToken(req.tenant?.id, token);
    next();
  } catch (err) {
    next(err);
  }
};

/** Requires at least one of the given permission codes (super_admin bypasses). */
export const requirePermission =
  (...codes: string[]): RequestHandler =>
  (req, _res, next) => {
    const auth = req.auth;
    if (!auth) return next(AppError.unauthorized());
    if (allows(auth, ...codes)) return next();
    next(AppError.forbidden());
  };
