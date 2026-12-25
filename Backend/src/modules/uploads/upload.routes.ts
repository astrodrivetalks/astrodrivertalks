import { Router, type Request } from 'express';
import { z } from 'zod';
import { env } from '../../config/environment.js';
import { AppError } from '../../shared/errors/AppError.js';
import { limiter } from '../../shared/middleware/rateLimit.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { objectId } from '../../shared/utils/zod.js';
import { auditChange } from '../audit/audit.middleware.js';
import { authenticate } from '../auth/auth.middleware.js';
import { formBody, readForm } from './multipart.js';
import { VISIBILITIES } from './upload.model.js';
import * as uploads from './upload.service.js';

/**
 * Images, PDFs and Word documents, stored in Supabase.
 *   POST   /uploads      multipart/form-data: `file`, and `visibility` = private (default) or public (images only)
 *   GET    /uploads      own files
 *   GET    /uploads/:id  one file with a link to open it
 *   DELETE /uploads/:id
 */
export const uploadRouter = Router();
uploadRouter.use(authenticate); // before the body is read

const ctx = (req: Request) => ({ tenantId: req.tenant!.id, auth: req.auth! });
const idOf = (req: Request) => z.object({ id: objectId }).parse(req.params).id;
const listQuery = z.object({ page: z.coerce.number().int().min(1).optional(), limit: z.coerce.number().int().min(1).max(100).optional() });
/** Public images have an address on this API; answer with the full one. */
const full = <T extends { url: string }>(req: Request, f: T): T => (f.url.startsWith('/') ? { ...f, url: `${req.protocol}://${req.get('host')}${env.API_PREFIX}${f.url}` } : f);

uploadRouter.post('/', limiter(15, 40), ...formBody, asyncHandler(async (req, res) => {
  const { file, form } = await readForm(req);
  const visibility = z.enum(VISIBILITIES).safeParse(form.get('visibility') ?? 'private');
  if (!visibility.success) throw AppError.badRequest('visibility must be private or public');
  const saved = await uploads.create(ctx(req), file, visibility.data);
  auditChange(req, { after: { _id: saved._id, name: saved.name } });
  res.status(201).json({ success: true, data: full(req, saved) });
}));

uploadRouter.get('/', asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = listQuery.parse(req.query);
  res.json({ success: true, data: await uploads.list(ctx(req), page, limit) });
}));

uploadRouter.get('/:id', asyncHandler(async (req, res) => {
  res.set('cache-control', 'no-store').json({ success: true, data: full(req, await uploads.get(ctx(req), idOf(req))) });
}));

uploadRouter.delete('/:id', asyncHandler(async (req, res) => {
  const f = await uploads.remove(ctx(req), idOf(req));
  auditChange(req, { before: { _id: f._id, name: f.name } });
  res.status(204).end();
}));
