import type { RequestHandler } from 'express';
import { verifyAccessToken } from './token.service.js';
import type { AuthContext } from '../../types.js';
import { AppError } from '../../shared/errors/AppError.js';
import { hasAdminAccess } from '../../shared/middleware/requireAdmin.js';
import { liveAccess } from './access.service.js';
import { ACCESS_COOKIE, isWebClient, readCookie } from './cookies.js';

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
  const expired = new AppError(401, 'TOKEN_EXPIRED', 'Invalid or expired access token');
  let auth: AuthContext;
  try { auth = verifyAccessToken(token); } catch { return next(expired); }
  if (!req.tenant || auth.tenantId !== String(req.tenant.id)) {
    return next(AppError.forbidden('Token does not belong to this tenant'));
  }
  try {
    const access = await liveAccess(req.tenant.id, auth.userId);
    if (!access) return next(AppError.unauthorized('Account is not active'));
    // Given admin access after signing in without the authenticator: the refresh asks for a new sign-in.
    if (!auth.mfa && hasAdminAccess(access)) return next(expired);
    req.auth = { ...auth, ...access };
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
    if (auth.userType === 'super_admin' || codes.some((c) => auth.permissions.includes(c))) return next();
    next(AppError.forbidden());
  };
