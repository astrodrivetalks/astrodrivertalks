import type { RequestHandler } from 'express';
import { TenantModel } from './tenant.model.js';
import { AppError } from '../../shared/errors/AppError.js';
import { env } from '../../config/environment.js';
import type { TenantContext } from '../../types.js';

const cache = new Map<string, { value: TenantContext; expiresAt: number }>();
const TTL_MS = 60_000;

/** The active tenant for a slug, or else for a host (custom domain), or else the default one. */
export async function findTenant(slug: string | undefined, host: string | undefined): Promise<TenantContext> {
  const headerSlug = slug?.trim().toLowerCase();
  const key = headerSlug ? `slug:${headerSlug}` : `host:${host}`;

  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  let tenant = headerSlug
    ? await TenantModel.findOne({ slug: headerSlug }).lean()
    : await TenantModel.findOne({ domains: host }).lean();
  if (!tenant && !headerSlug) tenant = await TenantModel.findOne({ slug: env.DEFAULT_TENANT_SLUG }).lean();

  if (!tenant) throw AppError.notFound('Tenant not found');
  if (tenant.status === 'suspended' || tenant.status === 'closed') throw AppError.forbidden('This business account is not active');

  const value: TenantContext = { id: tenant._id, slug: tenant.slug, name: tenant.name };
  cache.set(key, { value, expiresAt: Date.now() + TTL_MS });
  return value;
}

/**
 * Resolves the tenant from the request host (custom domain) or the `x-tenant` slug header,
 * falling back to DEFAULT_TENANT_SLUG. The resolved tenant is only a *context*: authenticated
 * requests are additionally checked against the tenant claim in the access token.
 */
export const resolveTenant: RequestHandler = async (req, _res, next) => {
  try {
    req.tenant = await findTenant(req.header('x-tenant'), req.hostname?.toLowerCase());
    next();
  } catch (err) {
    next(err);
  }
};
