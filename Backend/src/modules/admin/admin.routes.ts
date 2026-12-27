import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../auth/auth.middleware.js';
import { requireAdmin, requireSuperAdmin } from '../../shared/middleware/requireAdmin.js';
import { crudRouter } from '../../shared/crud/crud.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { AppError } from '../../shared/errors/AppError.js';
import { resources } from './resources.js';
import { dashboardStats } from './dashboard.service.js';
import { createAstrologerAccount, getAccountProfile, getUnlinkedAstrologer, saveUnlinkedAstrologer, updateAstrologerAccount } from './astrologer-account.js';
import { lookup } from './lookups.js';
import { adminPhotoRouter } from '../uploads/photo.routes.js';
import { SupportTicketModel } from '../support/ticket.model.js';
import { userDirectory } from '../users/user.directory.js';
import { resetMfa } from '../auth/mfa.service.js';
import { objectId } from '../../shared/utils/zod.js';
import { auditSummary, periodFilter } from '../audit/audit.service.js';
import { PermissionModuleModel } from '../roles/role.model.js';
import { ADMIN_TABS, MODULES, ROLE_APPS, seesAdmins, type ModuleDef } from '../roles/permission-catalog.js';

export const adminRouter = Router();
adminRouter.use(authenticate, requireAdmin);

adminRouter.get('/dashboard', requirePermission('DASHBOARD.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await dashboardStats(req.tenant!.id, (module) => req.auth!.userType === 'super_admin' || req.auth!.permissions.includes(`${module}.READ`)) });
}));

/** Pick lists for form fields that point at another module, e.g. the astrologer of a payout. */
adminRouter.get('/lookups/:name', asyncHandler(async (req, res) => {
  res.json({ success: true, data: await lookup(req, String(req.params.name)) });
}));

adminRouter.post('/tickets/:id/messages', requirePermission('TICKETS.WRITE'), asyncHandler(async (req, res) => {
  const body = z.object({ body: z.string().trim().min(1).max(4000) }).parse(req.body);
  const t = await SupportTicketModel.findOneAndUpdate(
    { _id: req.params.id, tenantId: req.tenant!.id, 'messages.199': { $exists: false } },
    { $push: { messages: { authorId: req.auth!.userId, authorType: 'agent', body: body.body } }, $set: { status: 'pending_customer' } },
    { returnDocument: 'after' },
  );
  if (!t) throw AppError.notFound('Ticket not found or thread is full');
  req.audit = { label: t.subject };
  res.status(201).json({ success: true, data: t });
}));

adminRouter.use(adminPhotoRouter);

/** The User Management list: accounts and astrologers together. Editing uses /users. */
adminRouter.get('/user-directory', requirePermission('USERS.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await userDirectory(req) });
}));

/** An astrologer's account and profile saved together. Needs access to both User Management and Astrologers. */
adminRouter.post('/users/astrologer', requirePermission('USERS.WRITE'), requirePermission('ASTROLOGERS.WRITE'), asyncHandler(async (req, res) => {
  res.status(201).json({ success: true, data: await createAstrologerAccount(req) });
}));
/** The same form for an astrologer who has no account yet; saving it with an email creates the account. */
adminRouter.get('/users/astrologer/:profileId', requirePermission('USERS.READ'), requirePermission('ASTROLOGERS.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getUnlinkedAstrologer(req) });
}));
adminRouter.patch('/users/astrologer/:profileId', requirePermission('USERS.WRITE'), requirePermission('ASTROLOGERS.WRITE'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await saveUnlinkedAstrologer(req) });
}));
adminRouter.get('/users/:id/astrologer', requirePermission('USERS.READ'), requirePermission('ASTROLOGERS.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await getAccountProfile(req) });
}));
adminRouter.patch('/users/:id/astrologer', requirePermission('USERS.WRITE'), requirePermission('ASTROLOGERS.WRITE'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await updateAstrologerAccount(req) });
}));

/** Lost phone: the user sets up a new authenticator at their next sign-in. */
adminRouter.post('/users/:id/mfa/reset', requireSuperAdmin, asyncHandler(async (req, res) => {
  const user = await resetMfa(req.tenant!.id, objectId.parse(req.params.id));
  req.audit = { label: user.name };
  res.json({ success: true, data: { reset: true } });
}));

/** Audit counts for every page by category, split into portal and mobile. The entries themselves are GET /audit-logs. */
adminRouter.get('/audit-logs/summary', requirePermission('AUDIT_LOGS.READ'), asyncHandler(async (req, res) => {
  res.json({ success: true, data: await auditSummary(req.tenant!.id, periodFilter(req)) });
}));

/** The menu modules a role can be granted, grouped like the menus. Read from the `permission_modules` collection. */
adminRouter.get('/permission-modules', requirePermission('ROLES.READ'), asyncHandler(async (req, res) => {
  const app = z.enum(ROLE_APPS).default('admin').parse(req.query.app ?? undefined);
  const fromDb = await PermissionModuleModel.find({ app, active: true }, { _id: 0, key: 1, group: 1, groupOrder: 1, order: 1, label: 1, icon: 1, description: 1, actions: 1, parent: 1 })
    .sort({ groupOrder: 1, order: 1 }).lean();
  // Falls back to the code catalog until the first sync has run.
  const modules = (fromDb.length ? fromDb : MODULES.filter((m) => m.app === app)) as Omit<ModuleDef, 'app'>[];
  const groups: { name: string; modules: typeof modules }[] = [];
  for (const m of modules) {
    if (ADMIN_TABS.includes(m.key) && !seesAdmins(req.auth!.userType)) continue;
    const g = groups.at(-1)?.name === m.group ? groups.at(-1)! : (groups.push({ name: m.group, modules: [] }), groups.at(-1)!);
    g.modules.push(m);
  }
  res.json({ success: true, data: { app, actions: ['SHOW', 'READ', 'WRITE', 'DELETE'], groups } });
}));

for (const r of resources) adminRouter.use(`/${r.name}`, crudRouter(r));
