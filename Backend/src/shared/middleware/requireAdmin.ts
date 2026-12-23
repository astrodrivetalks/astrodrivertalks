import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError.js';

export const ADMIN_USER_TYPES = ['super_admin', 'tenant_admin', 'tenant_staff'];

/** Admin panel access: an admin account type, or any account holding an admin-panel role (a non-APP_ permission). */
export const hasAdminAccess = (auth: { userType: string; permissions: string[] }) =>
  ADMIN_USER_TYPES.includes(auth.userType) || auth.permissions.some((p) => !p.startsWith('APP_'));

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(AppError.unauthorized());
  if (!hasAdminAccess(req.auth)) return next(AppError.forbidden('Admin access required'));
  next();
};

export const requireSuperAdmin: RequestHandler = (req, _res, next) => {
  if (req.auth?.userType !== 'super_admin') return next(AppError.forbidden('Super Admin access required'));
  next();
};
