import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/auth.middleware.js';
import { requireAdmin } from '../../shared/middleware/requireAdmin.js';
import { crudRouter } from '../../shared/crud/crud.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { resources } from './resources.js';
import { dashboardStats } from './dashboard.service.js';
import { SupportTicketModel } from '../support/ticket.model.js';
import { audit } from '../audit/audit.model.js';

export const adminRouter = Router();
adminRouter.use(authenticate, requireAdmin);

adminRouter.get('/dashboard', asyncHandler(async (req, res) => {
  res.json({ success: true, data: await dashboardStats(req.tenant!.id) });
}));

adminRouter.post('/tickets/:id/messages', asyncHandler(async (req, res) => {
  const body = z.object({ body: z.string().trim().min(1).max(4000) }).parse(req.body);
  const t = await SupportTicketModel.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenant!.id, 'messages.199': { $exists: false } },
    { $push: { messages: { authorId: req.auth!.userId, authorType: 'agent', body: body.body } }, $set: { status: 'pending_customer' } },
    { returnDocument: 'after' },
  );
  if (!t) throw AppError.notFound('Ticket not found or thread is full');
  audit({ tenantId: req.tenant!.id, actorId: req.auth!.userId, action: 'tickets.reply', resourceType: 'tickets', resourceId: String(t._id) });
  res.status(201).json({ success: true, data: t });
}));

for (const r of resources) adminRouter.use(`/${r.name}`, crudRouter(r));
