import type { RequestHandler } from 'express';
import { verifyAccessToken } from './token.service.js';
import { AppError } from '../../shared/errors/AppError.js';

/** Requires a valid access token whose tenant claim matches the resolved request tenant. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.header('authorization');
  if (!header?.startsWith('Bearer ')) return next(AppError.unauthorized());
  try {
    const auth = verifyAccessToken(header.slice(7));
    if (!req.tenant || auth.tenantId !== String(req.tenant.id)) {
      return next(AppError.forbidden('Token does not belong to this tenant'));
    }
    req.auth = auth;
    next();
  } catch {
    next(AppError.unauthorized('Invalid or expired access token'));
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
