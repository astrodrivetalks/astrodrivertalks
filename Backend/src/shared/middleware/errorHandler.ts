import type { ErrorRequestHandler, RequestHandler } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { AppError } from '../errors/AppError.js';
import { logger } from '../../config/logger.js';

export const notFoundHandler: RequestHandler = (req, _res, next) =>
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  let error: AppError;
  if (err instanceof AppError) error = err;
  else if (err instanceof z.ZodError) error = AppError.badRequest('Validation failed', z.flattenError(err).fieldErrors);
  else if (err instanceof mongoose.Error.ValidationError) error = AppError.badRequest('Validation failed', err.errors);
  else if (err instanceof mongoose.Error.CastError) error = AppError.badRequest(`Invalid ${err.path}`);
  else if ((err as { code?: number })?.code === 11000) error = AppError.conflict('A record with these details already exists');
  else {
    logger.error({ err, path: req.originalUrl }, 'Unhandled error');
    error = new AppError(500, 'INTERNAL_ERROR', 'Something went wrong');
  }

  res.status(error.statusCode).json({
    success: false,
    error: { code: error.code, message: error.message, details: error.details },
  });
};
