import type { Request, RequestHandler, Response } from 'express';
import { logger } from '../../config/logger.js';
import type { AuthContext } from '../../types.js';
import { UserModel } from '../users/user.model.js';
import { auditRoute, type AuditRoute, type Source } from './audit.catalog.js';
import { diff, labelOf, type FieldChange } from './audit.diff.js';
import { AuditLogModel } from './audit.model.js';

/** What a handler knows and the URL doesn't. Everything else is filled in by auditTrail. */
export interface AuditDetail {
  /** The signed-in user, for routes that don't run `authenticate` (sign-in, sign-out). */
  auth?: AuthContext;
  resourceId?: string;
  label?: string;
  changes?: FieldChange[];
}

/** Records the affected document with its previous and new values. */
export function auditChange(req: Request, c: { before?: unknown; after?: unknown; touched?: string[] }) {
  const doc = (c.after ?? c.before) as { _id?: unknown } | null | undefined;
  req.audit = { ...req.audit, resourceId: doc?._id ? String(doc._id) : undefined, label: labelOf(doc) ?? labelOf(c.before), changes: diff(c.before, c.after, c.touched) };
}

/** Clients send `x-app-platform`; app builds without it are recognised by their HTTP library. */
function client(req: Request): { source: Source; platform: 'web' | 'android' | 'ios' } {
  const sent = req.header('x-app-platform')?.toLowerCase();
  const ua = req.header('user-agent') ?? '';
  const platform = sent === 'android' || sent === 'ios' || sent === 'web' ? sent
    : /^okhttp\//i.test(ua) ? 'android' : /CFNetwork\/.*Darwin/i.test(ua) ? 'ios' : 'web';
  return { platform, source: platform === 'web' ? 'portal' : 'mobile' };
}

const names = new Map<string, { name?: string; expiresAt: number }>();
async function actorName(id: string) {
  const hit = names.get(id);
  if (hit && hit.expiresAt > Date.now()) return hit.name;
  const name = (await UserModel.findById(id, { name: 1 }).lean())?.name;
  if (names.size > 5_000) names.clear();
  names.set(id, { name, expiresAt: Date.now() + 60_000 });
  return name;
}

function shouldLog(route: AuditRoute, auth: AuthContext | undefined, status: number) {
  const ok = status < 400;
  if (route.module.key === 'AUTH') {
    if (ok) return !!auth;
    // Wrong password or code, or a blocked account. Not form typos or rate-limited retries.
    return status === 401 || status === 403 || (status === 400 && route.verb === 'login-email-code');
  }
  return !!auth && (ok || ![400, 401, 404, 429].includes(status));
}

async function write(req: Request, res: Response, route: AuditRoute) {
  const { auth = req.auth, resourceId, label, changes } = req.audit ?? {};
  const { source, platform } = client(req);
  if (!shouldLog(route, auth, res.statusCode)) return;
  const success = res.statusCode < 400;
  await AuditLogModel.create({
    tenantId: req.tenant?.id,
    actorId: auth?.userId,
    actorName: auth ? await actorName(auth.userId) : undefined,
    actorType: auth?.userType ?? 'guest',
    actorRoles: auth?.roles,
    action: `${route.resourceType}.${route.verb}`,
    crud: route.crud,
    module: route.module.key,
    group: route.module.group,
    resourceType: route.resourceType,
    resourceId: resourceId ?? route.resourceId,
    resourceLabel: label,
    changes: success && changes?.length ? changes : undefined, // a failed request changed nothing
    outcome: success ? 'success' : 'failed',
    statusCode: res.statusCode,
    source,
    platform,
    page: req.header('x-app-page')?.slice(0, 200),
    ip: req.ip,
  });
}

const MAX_WAIT_MS = 1_500;

/**
 * Logs every create, update and delete, portal and mobile, in one place. The entry is written just before the response is
 * sent, because serverless hosts pause the process afterwards. Auditing never fails a request: errors are only
 * logged, and a slow write stops holding the response after MAX_WAIT_MS.
 */
export const auditTrail: RequestHandler = (req, res, next) => {
  const route = auditRoute(req.method, req.path);
  if (!route) return next();
  const end = res.end.bind(res) as (...args: unknown[]) => Response;
  let ending = false;
  res.end = ((...args: unknown[]) => {
    if (ending) return res;
    ending = true;
    const saved = write(req, res, route).catch((err) => logger.error({ err, action: route.verb, module: route.module.key }, 'Audit write failed'));
    let timer: NodeJS.Timeout;
    const timeout = new Promise<void>((done) => { timer = setTimeout(done, MAX_WAIT_MS); });
    void Promise.race([saved, timeout]).then(() => { clearTimeout(timer); end(...args); });
    return res;
  }) as typeof res.end;
  next();
};
