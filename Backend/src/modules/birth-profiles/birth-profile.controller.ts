import type { Request, Response } from 'express';
import { auditChange } from '../audit/audit.middleware.js';
import * as service from './birth-profile.service.js';

const owner = (req: Request) => ({ tenantId: req.tenant!.id, userId: req.auth!.userId });
const id = (req: Request) => String(req.params.id);

export const list = async (req: Request, res: Response) =>
  res.json({ success: true, data: await service.list(owner(req), res.locals.query) });
export const get = async (req: Request, res: Response) =>
  res.json({ success: true, data: await service.get(owner(req), id(req)) });
export const create = async (req: Request, res: Response) => {
  const after = await service.create(owner(req), req.body);
  auditChange(req, { after });
  res.status(201).json({ success: true, data: after });
};
export const update = async (req: Request, res: Response) => {
  const before = await service.get(owner(req), id(req));
  const after = await service.update(owner(req), id(req), req.body);
  auditChange(req, { before, after });
  res.json({ success: true, data: after });
};
export const remove = async (req: Request, res: Response) => {
  const before = await service.get(owner(req), id(req));
  await service.remove(owner(req), id(req));
  auditChange(req, { before });
  res.status(204).end();
};
