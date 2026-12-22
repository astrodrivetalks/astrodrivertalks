import type { RequestHandler } from 'express';
import { AppError } from '../errors/AppError.js';

export const ADMIN_USER_TYPES = ['super_admin', 'tenant_admin', 'tenant_staff'];

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.auth) return next(AppError.unauthorized());
  if (!ADMIN_USER_TYPES.includes(req.auth.userType)) return next(AppError.forbidden('Admin access required'));
  next();
};

export const requireSuperAdmin: RequestHandler = (req, _res, next) => {
  if (req.auth?.userType !== 'super_admin') return next(AppError.forbidden('Super Admin access required'));
  next();
};
