import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/AppError.js';

type Schemas = { body?: z.ZodType; query?: z.ZodType; params?: z.ZodType };

/** Validates and replaces req.body / parsed query / params. Parsed query is stored on res.locals.query. */
export const validate =
  (schemas: Schemas): RequestHandler =>
  (req, res, next) => {
    for (const key of ['body', 'query', 'params'] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key]);
      if (!result.success) {
        return next(AppError.badRequest(`Invalid request ${key}`, z.flattenError(result.error).fieldErrors));
      }
      if (key === 'query') res.locals.query = result.data;
      else (req as unknown as Record<string, unknown>)[key] = result.data;
    }
    next();
  };
