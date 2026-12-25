import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AppError } from '../errors/AppError.js';
import { logger } from '../../config/logger.js';

export const notFoundHandler: RequestHandler = (req, _res, next) =>
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));

/** The error as the client may see it. Unexpected errors become a plain 500. */
export function toAppError(err: unknown): AppError {
  if (err instanceof AppError) return err;
  if (err instanceof z.ZodError) return AppError.badRequest('Validation failed', z.flattenError(err).fieldErrors);
  if (err instanceof mongoose.Error.ValidationError) return AppError.badRequest('Validation failed', err.errors);
  if (err instanceof mongoose.Error.CastError) return AppError.badRequest(`Invalid ${err.path}`);
  if ((err as { code?: number })?.code === 11000) return AppError.conflict('A record with these details already exists');
  return new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const error = toAppError(err);
  if (error.code === 'INTERNAL_ERROR') logger.error({ err, path: req.originalUrl }, 'Unhandled error');
  res.status(error.statusCode).json({
    success: false,
    error: { code: error.code, message: error.message, details: error.details },
  });
};
