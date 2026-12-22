import { Router, type Request, type RequestHandler } from 'express';
import type { Model } from 'mongoose';
import { z } from 'zod';
import { AppError } from '../errors/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex, flatten } from '../utils/flatten.js';
import { audit } from '../../modules/audit/audit.model.js';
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
  projection?: string;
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
  const scopeFilter = (req: Request) => (r.scope === 'tenant' ? { tenantId: req.tenant!.id } : {});
  const updateSchema = r.update ?? r.create.partial();

  const withPopulate = <Q extends { populate: (p: { path: string; select: string }) => Q }>(q: Q) => {
    for (const p of r.populate ?? []) q = q.populate(p);
    return q;
  };

  router.get('/', guard(r, 'READ'), asyncHandler(async (req, res) => {
    const parsed = listQuery.safeParse(req.query);
    if (!parsed.success) throw AppError.badRequest('Invalid query', z.flattenError(parsed.error).fieldErrors);
    const { page = 1, limit = 20, q, sort } = parsed.data;

    const filter: Record<string, unknown> = { ...scopeFilter(req) };
    for (const f of r.filterFields ?? []) {
      const v = req.query[f];
      if (typeof v === 'string' && v !== '') filter[f] = v === 'true' ? true : v === 'false' ? false : v;
    }
    if (q && r.searchFields?.length) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = r.searchFields.map((f) => ({ [f]: rx }));
    }
    const sortSpec = sort ? { [sort.replace(/^-/, '')]: sort.startsWith('-') ? -1 : 1 } : (r.defaultSort ?? { createdAt: -1 });

    const [items, total] = await Promise.all([
      withPopulate(r.model.find(filter, r.projection).sort(sortSpec as Record<string, 1 | -1>).skip((page - 1) * limit).limit(limit)).lean(),
      r.model.countDocuments(filter),
    ]);
    res.json({ success: true, data: { items, total, page, limit } });
  }));

  router.get('/:id', guard(r, 'READ'), asyncHandler(async (req, res) => {
    const doc = await withPopulate(r.model.findOne({ _id: req.params.id, ...scopeFilter(req) }, r.projection)).lean();
    if (!doc) throw AppError.notFound();
    res.json({ success: true, data: doc });
  }));

  if (r.readOnly) return router;

  if (r.allowCreate !== false) router.post('/', guard(r, 'WRITE'), asyncHandler(async (req, res) => {
    const parsed = r.create.safeParse(req.body);
    if (!parsed.success) throw AppError.badRequest('Validation failed', z.flattenError(parsed.error).fieldErrors);
    let data: Record<string, unknown> = { ...parsed.data, ...scopeFilter(req) };
    if (r.autoCode && !data[r.autoCode.field]) {
      data[r.autoCode.field] = await nextCode(req.tenant!.id, r.name, r.autoCode.prefix);
    }
    if (r.beforeCreate) data = await r.beforeCreate(data, req);
    const doc = await r.model.create(data);
    audit({
      tenantId: req.tenant!.id, actorId: req.auth!.userId, actorType: req.auth!.userType,
      action: `${r.name}.create`, resourceType: r.name, resourceId: String(doc._id), ip: req.ip,
      changes: Object.keys(parsed.data),
    });
    res.status(201).json({ success: true, data: doc.toJSON() });
  }));

  router.patch('/:id', guard(r, 'WRITE'), asyncHandler(async (req, res) => {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) throw AppError.badRequest('Validation failed', z.flattenError(parsed.error).fieldErrors);
    let data = parsed.data as Record<string, unknown>;
    if (r.beforeUpdate) data = await r.beforeUpdate(data, req);
    const prev = r.afterUpdate ? await r.model.findOne({ _id: req.params.id, ...scopeFilter(req) }).lean() : null;
    const doc = await r.model.findOneAndUpdate(
      { _id: req.params.id, ...scopeFilter(req) },
      { $set: flatten(data) },
      { returnDocument: 'after', runValidators: true },
    );
    if (!doc) throw AppError.notFound();
    if (r.afterUpdate) await r.afterUpdate(prev, doc, req);
    audit({
      tenantId: req.tenant!.id, actorId: req.auth!.userId, actorType: req.auth!.userType,
      action: `${r.name}.update`, resourceType: r.name, resourceId: String(doc._id), ip: req.ip,
      changes: Object.keys(flatten(data)),
    });
    res.json({ success: true, data: doc.toJSON() });
  }));

  if (r.allowDelete !== false) {
    router.delete('/:id', guard(r, 'DELETE'), asyncHandler(async (req, res) => {
      if (r.beforeDelete) await r.beforeDelete(String(req.params.id), req);
      const doc = await r.model.findOneAndDelete({ _id: req.params.id, ...scopeFilter(req) });
      if (!doc) throw AppError.notFound();
      audit({
        tenantId: req.tenant!.id, actorId: req.auth!.userId, actorType: req.auth!.userType,
        action: `${r.name}.delete`, resourceType: r.name, resourceId: String(doc._id), ip: req.ip,
      });
      res.status(204).end();
    }));
  }
  return router;
}
