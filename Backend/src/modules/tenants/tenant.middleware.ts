import type { RequestHandler } from 'express';
import { TenantModel } from './tenant.model.js';
import { AppError } from '../../shared/errors/AppError.js';
import { env } from '../../config/environment.js';
import type { TenantContext } from '../../types.js';

const cache = new Map<string, { value: TenantContext; expiresAt: number }>();
const TTL_MS = 60_000;

/**
 * Resolves the tenant from the request host (custom domain) or the `x-tenant` slug header,
 * falling back to DEFAULT_TENANT_SLUG. The resolved tenant is only a *context*: authenticated
 * requests are additionally checked against the tenant claim in the access token.
 */
export const resolveTenant: RequestHandler = async (req, _res, next) => {
  try {
    const headerSlug = req.header('x-tenant')?.trim().toLowerCase();
    const host = req.hostname?.toLowerCase();
    const key = headerSlug ? `slug:${headerSlug}` : `host:${host}`;

    const cached = cache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      req.tenant = cached.value;
      return next();
    }

    let tenant = headerSlug
      ? await TenantModel.findOne({ slug: headerSlug }).lean()
      : await TenantModel.findOne({ domains: host }).lean();
    if (!tenant && !headerSlug) tenant = await TenantModel.findOne({ slug: env.DEFAULT_TENANT_SLUG }).lean();

    if (!tenant) return next(AppError.notFound('Tenant not found'));
    if (tenant.status === 'suspended' || tenant.status === 'closed') {
      return next(AppError.forbidden('This business account is not active'));
    }

    const value: TenantContext = { id: tenant._id, slug: tenant.slug, name: tenant.name };
    cache.set(key, { value, expiresAt: Date.now() + TTL_MS });
    req.tenant = value;
    next();
  } catch (err) {
    next(err);
  }
};
