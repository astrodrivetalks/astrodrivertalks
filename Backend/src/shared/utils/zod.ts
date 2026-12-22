import { z } from 'zod';

// NOTE: never use .default() in request schemas — Zod 4 applies defaults inside .partial(),
// which would overwrite stored values on PATCH. Defaults live in the Mongoose models.
export const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
export const money = z.number().int('Use minor units (e.g. paise)').min(0);
export const isoDate = z.iso.date();
export const dateTime = z.coerce.date();
export const status = <T extends readonly [string, ...string[]]>(values: T) => z.enum(values);
export const tags = z.array(z.string().trim().min(1)).max(50);
export const code = z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9_-]+$/, 'Letters, numbers, - and _ only');
