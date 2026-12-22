import type { RequestHandler } from 'express';
import { verifyAccessToken } from './token.service.js';
import { AppError } from '../../shared/errors/AppError.js';
import { ACCESS_COOKIE, isWebClient, readCookie } from './cookies.js';

/**
 * Requires a valid access token whose tenant claim matches the resolved request tenant. The token comes from
 * `Authorization: Bearer` (mobile, scripts) or the httpOnly `adt_access` cookie (web, with `x-client: web`).
 */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.header('authorization');
  let token: string | undefined;
  if (header?.startsWith('Bearer ')) token = header.slice(7);
  else {
    token = readCookie(req, ACCESS_COOKIE);
    if (token && !isWebClient(req)) return next(AppError.forbidden('Cookie sessions require the x-client: web header'));
  }
  if (!token) return next(AppError.unauthorized());
  try {
    const auth = verifyAccessToken(token);
    if (!req.tenant || auth.tenantId !== String(req.tenant.id)) {
      return next(AppError.forbidden('Token does not belong to this tenant'));
    }
    req.auth = auth;
    next();
  } catch {
    next(new AppError(401, 'TOKEN_EXPIRED', 'Invalid or expired access token'));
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
