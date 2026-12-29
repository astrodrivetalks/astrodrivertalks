import { Router, type Request, type RequestHandler } from 'express';
import type { Model } from 'mongoose';
import { z } from 'zod';
import { AppError } from '../errors/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex, flatten } from '../utils/flatten.js';
import { auditChange } from '../../modules/audit/audit.middleware.js';
import { CONTACT_FIELDS, hideAstrologerContact } from '../../modules/users/contact-privacy.js';
import { nextCode } from '../../modules/users/counter.model.js';
import { moduleKey, type Action } from '../../modules/roles/permission-catalog.js';

export interface CrudResource {
  /** URL segment, e.g. "astrologers" */
  name: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: Model<any>;
  /** tenant = rows belong to the request tenant; platform = global rows managed by Super Admin */
  scope: 'tenant' | 'platform';
  create: z.ZodObject;
  update?: z.ZodType;
  searchFields?: string[];
  /** Query params accepted as exact-match filters, e.g. status, type */
  filterFields?: string[];
  /** Extra list conditions computed from the request, e.g. a date range. */
  listFilter?: (req: Request) => Record<string, unknown>;
  /** Replaces `scope` when listing and opening records, e.g. to also show a global one. Changes still follow `scope`. */
  readScope?: (req: Request) => Record<string, unknown>;
  /** Limits which records this person can list and open. Changes are checked in beforeCreate / beforeUpdate / remove. */
  visibleWhen?: (req: Request) => Record<string, unknown>;
  defaultSort?: Record<string, 1 | -1>;
  /** Auto-generated human code, e.g. { field: 'code', prefix: 'CON' } */
  autoCode?: { field: string; prefix: string };
  readOnly?: boolean;
  allowCreate?: boolean;
  allowDelete?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  afterUpdate?: (prev: any, next: any, req: Request) => Promise<void>;
  populate?: { path: string; select: string }[];
  beforeCreate?: (data: Record<string, unknown>, req: Request) => Promise<Record<string, unknown>> | Record<string, unknown>;
  beforeUpdate?: (data: Record<string, unknown>, req: Request) => Promise<Record<string, unknown>> | Record<string, unknown>;
  /** Throw to stop a delete (e.g. a role that is still assigned). */
  beforeDelete?: (id: string, req: Request) => Promise<void>;
  /** Only records matching this can be deleted; for others the message says why. Checked in the delete itself. */
  deletableWhen?: { filter: Record<string, unknown>; message: string };
  /** Replaces the delete, for records that are hidden instead of removed. Returns what changed, for the audit log. */
  remove?: (id: string, req: Request) => Promise<{ before: unknown; after: unknown }>;
  projection?: string;
  /**
   * Fields only a Super Admin may see or change. Mark them `select: false` in the model, so no other query returns them.
   * They are returned when a Super Admin opens one record, never in lists, and the audit log hides their values.
   */
  superAdminFields?: string[];
  /** Replaces the plain `{ field: regex }` search, e.g. to keep a value from being found by people who may not see it. */
  searchCondition?: (req: Request) => (field: string, rx: RegExp) => Record<string, unknown>;
}

const listQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  q: z.string().trim().max(100).optional(),
  sort: z.string().regex(/^-?[A-Za-z0-9_.]+$/).optional(),
});

/** Permission check: `<MODULE>.<ACTION>`, where the module is the resource name, e.g. promo-codes → PROMO_CODES.WRITE. */
function can(req: Request, r: CrudResource, action: Action) {
  const auth = req.auth!;
  if (auth.userType === 'super_admin') return true;
  if (r.scope === 'platform') return false; // global data is Super Admin-only
  return auth.permissions.includes(`${moduleKey(r.name)}.${action}`);
}

const guard =
  (r: CrudResource, action: Action): RequestHandler =>
  (req, _res, next) =>
    can(req, r, action) ? next() : next(AppError.forbidden(`You don't have ${action.toLowerCase()} permission for ${r.name.replace(/-/g, ' ')}`));

export function crudRouter(r: CrudResource) {
  const router = Router();
  const restricted = r.superAdminFields ?? [];
  const isSuper = (req: Request) => req.auth!.userType === 'super_admin';
  const assertMayWrite = (req: Request, data: Record<string, unknown>) => {
    const denied = restricted.filter((f) => data[f] !== undefined);
    if (denied.length && !isSuper(req)) throw AppError.forbidden(`Only a Super Admin can change: ${denied.join(', ')}`);
  };
  /** Audits a change, saying that a restricted field was set but not its value. */
  const audit = (req: Request, c: { before?: unknown; after?: Record<string, unknown>; touched?: string[] }) => {
    const after = c.after && Object.fromEntries(Object.entries(c.after).filter(([k]) => !restricted.includes(k)));
    auditChange(req, { ...c, after });
    for (const field of restricted) if (c.touched?.includes(field)) req.audit!.changes!.push({ field, to: '[hidden]' });
    if (r.name === 'users' && c.after?.userType === 'astrologer') {
      req.audit!.changes = req.audit!.changes!.map((x) => (CONTACT_FIELDS.includes(x.field) ? { field: x.field, to: '[hidden]' } : x));
    }
  };
  const scopeFilter = (req: Request) => (r.scope === 'tenant' ? { tenantId: req.tenant!.id } : {});
  const readFilter = (req: Request) => r.readScope?.(req) ?? scopeFilter(req);
  const updateSchema = r.update ?? r.create.partial();

  const withPopulate = <Q extends { populate: (p: { path: string; select: string }) => Q }>(q: Q) => {
    for (const p of r.populate ?? []) q = q.populate(p);
    return q;
  };

  router.get('/', guard(r, 'READ'), asyncHandler(async (req, res) => {
    const parsed = listQuery.safeParse(req.query);
    if (!parsed.success) throw AppError.badRequest('Invalid query', z.flattenError(parsed.error).fieldErrors);
    const { page = 1, limit = 20, q, sort } = parsed.data;

    const filter: Record<string, unknown> = { ...r.listFilter?.(req), ...readFilter(req) };
    for (const f of r.filterFields ?? []) {
      const v = req.query[f];
      if (typeof v === 'string' && v !== '') filter[f] = v === 'true' ? true : v === 'false' ? false : v;
    }
    if (r.visibleWhen) filter.$and = [r.visibleWhen(req)];
    if (q && r.searchFields?.length) {
      const rx = new RegExp(escapeRegex(q), 'i');
      const condition = r.searchCondition?.(req) ?? ((f: string) => ({ [f]: rx }));
      filter.$or = r.searchFields.map((f) => condition(f, rx));
    }
    if (sort && (restricted.includes(sort.replace(/^-/, '')) || (r.name === 'users' && !isSuper(req) && CONTACT_FIELDS.includes(sort.replace(/^-/, ''))))) throw AppError.badRequest('Cannot sort by this field'); // the order would hint at the values
    const sortSpec = sort ? { [sort.replace(/^-/, '')]: sort.startsWith('-') ? -1 : 1 } : (r.defaultSort ?? { createdAt: -1 });

    const [items, total] = await Promise.all([
      withPopulate(r.model.find(filter, r.projection).sort(sortSpec as Record<string, 1 | -1>).skip((page - 1) * limit).limit(limit)).lean(),
      r.model.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items: hideAstrologerContact(req, items), total, page, limit } });
  }));

  router.get('/:id', guard(r, 'READ'), asyncHandler(async (req, res) => {
    const one = r.model.findOne({ _id: req.params.id, ...readFilter(req), ...r.visibleWhen?.(req) }, r.projection);
    if (restricted.length && isSuper(req)) one.select(restricted.map((f) => `+${f}`).join(' '));
    const doc = await withPopulate(one).lean();
    if (!doc) throw AppError.notFound();
    res.json({ success: true, data: hideAstrologerContact(req, doc) });
  }));

  if (r.readOnly) return router;

  if (r.allowCreate !== false) router.post('/', guard(r, 'WRITE'), asyncHandler(async (req, res) => {
    const parsed = r.create.safeParse(req.body);
    if (!parsed.success) throw AppError.badRequest('Validation failed', z.flattenError(parsed.error).fieldErrors);
    assertMayWrite(req, parsed.data);
    let data: Record<string, unknown> = { ...parsed.data, ...scopeFilter(req) };
    if (r.autoCode && !data[r.autoCode.field]) {
      data[r.autoCode.field] = await nextCode(req.tenant!.id, r.name, r.autoCode.prefix);
    }
    if (r.beforeCreate) data = await r.beforeCreate(data, req);
    const doc = await r.model.create(data);
    audit(req, { after: doc.toJSON(), touched: Object.keys(data) });
    res.status(201).json({ success: true, data: hideAstrologerContact(req, doc.toJSON()) });
  }));

  router.patch('/:id', guard(r, 'WRITE'), asyncHandler(async (req, res) => {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) throw AppError.badRequest('Validation failed', z.flattenError(parsed.error).fieldErrors);
    let data = parsed.data as Record<string, unknown>;
    assertMayWrite(req, data);
    if (r.beforeUpdate) data = await r.beforeUpdate(data, req);
    const prev = await r.model.findOne({ _id: req.params.id, ...scopeFilter(req) }).lean();
    const doc = await r.model.findOneAndUpdate(
      { _id: req.params.id, ...scopeFilter(req) },
      { $set: flatten(data) },
      { returnDocument: 'after', runValidators: true },
    );
    if (!doc) throw AppError.notFound();
    if (r.afterUpdate) await r.afterUpdate(prev, doc, req);
    audit(req, { before: prev, after: doc.toJSON(), touched: Object.keys(data) });
    res.json({ success: true, data: hideAstrologerContact(req, doc.toJSON()) });
  }));

  if (r.allowDelete !== false) {
    router.delete('/:id', guard(r, 'DELETE'), asyncHandler(async (req, res) => {
      if (r.beforeDelete) await r.beforeDelete(String(req.params.id), req);
      if (r.remove) {
        auditChange(req, await r.remove(String(req.params.id), req));
        res.status(204).end();
        return;
      }
      const own = { _id: req.params.id, ...scopeFilter(req) };
      const doc = await r.model.findOneAndDelete({ $and: [own, r.deletableWhen?.filter ?? {}] });
      if (!doc && r.deletableWhen && (await r.model.exists(own))) throw AppError.conflict(r.deletableWhen.message);
      if (!doc) throw AppError.notFound();
      auditChange(req, { before: doc.toJSON() });
      res.status(204).end();
    }));
  }
  return router;
}
