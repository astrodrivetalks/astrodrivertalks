import { Router, type Request } from 'express';
import { z } from 'zod';
import { limiter } from '../../shared/middleware/rateLimit.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { objectId } from '../../shared/utils/zod.js';
import { auditChange } from '../audit/audit.middleware.js';
import { requirePermission as can } from '../auth/auth.middleware.js';
import * as sessions from './session.service.js';

/** Live chat and calls, mounted under /me/consultations. The service checks that the caller is one of the two people. */
export const sessionRouter = Router();

const ctx = (req: Request) => ({ tenantId: req.tenant!.id, userId: req.auth!.userId });
const id = (req: Request) => objectId.parse(req.params.id);
const read = can('APP_CONSULTATIONS.READ');
const write = can('APP_CONSULTATIONS.WRITE');

sessionRouter.get('/:id', read, asyncHandler(async (req, res) => {
  res.json({ success: true, data: await sessions.details(ctx(req), id(req)) });
}));
sessionRouter.get('/:id/messages', read, asyncHandler(async (req, res) => {
  res.json({ success: true, data: await sessions.transcript(ctx(req), id(req)) });
}));
sessionRouter.post('/:id/join', write, asyncHandler(async (req, res) => {
  const data = await sessions.join(ctx(req), id(req));
  req.audit = { label: data.code };
  res.json({ success: true, data });
}));
sessionRouter.post('/:id/sync', write, asyncHandler(async (req, res) => {
  const { since } = z.object({ since: z.coerce.date().optional() }).parse(req.body ?? {});
  res.json({ success: true, data: await sessions.sync(ctx(req), id(req), since) });
}));
sessionRouter.post('/:id/messages', write, limiter(1, 120), asyncHandler(async (req, res) => {
  const { id: messageId, body } = z.object({ id: objectId.optional(), body: z.string().trim().min(1).max(2000) }).parse(req.body);
  res.status(201).json({ success: true, data: await sessions.send(ctx(req), id(req), body, messageId) });
}));
sessionRouter.post('/:id/end', write, asyncHandler(async (req, res) => {
  const { before, after, view } = await sessions.end(ctx(req), id(req));
  auditChange(req, { before, after });
  res.json({ success: true, data: view });
}));
