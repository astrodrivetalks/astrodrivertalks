import type { Request } from 'express';
import type { Model } from 'mongoose';
import { AppError } from '../../shared/errors/AppError.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { roleScope, visibleRoles } from '../roles/role.admin.js';
import { RoleModel } from '../roles/role.model.js';
import { visibleUserTypes } from '../users/user.access.js';
import { UserModel } from '../users/user.model.js';

/**
 * Names for the pick lists in admin forms. A role that can open a form also gets the names that form needs,
 * without READ on the module they come from (e.g. Finance picks an astrologer for a payout).
 */
interface Lookup {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: Model<any>;
  label: string;
  /** Also returned, for forms that need to recognise a built-in row whatever its name is. */
  extra?: string[];
  filter?: Record<string, unknown>;
  /** READ on any of these modules is enough. */
  modules: string[];
}

const LOOKUPS: Record<string, Lookup> = {
  customers: { model: UserModel, label: 'name', filter: { userType: 'customer' }, modules: ['USERS', 'REFUNDS'] },
  astrologers: { model: AstrologerModel, label: 'displayName', modules: ['ASTROLOGERS', 'PAYOUTS'] },
  // Sign-in accounts that can be linked to an astrologer profile.
  'astrologer-accounts': { model: UserModel, label: 'name', filter: { userType: 'astrologer' }, modules: ['ASTROLOGERS'] },
  roles: { model: RoleModel, label: 'name', extra: ['code', 'app'], modules: ['ROLES', 'USERS'] },
};

export async function lookup(req: Request, name: string) {
  const l = Object.hasOwn(LOOKUPS, name) ? LOOKUPS[name] : undefined;
  if (!l) throw AppError.notFound('Unknown list');
  const auth = req.auth!;
  // User Management only gives the names of customers when its Customer tab is on.
  const modules = name === 'customers' && !visibleUserTypes(req).includes('customer') ? l.modules.filter((m) => m !== 'USERS') : l.modules;
  if (auth.userType !== 'super_admin' && !modules.some((m) => auth.permissions.includes(`${m}.READ`))) throw AppError.forbidden();
  const rows = await l.model.find({ ...l.filter, tenantId: req.tenant!.id, ...(name === 'roles' ? { ...roleScope(req), ...visibleRoles(req) } : {}) }, { [l.label]: 1, ...Object.fromEntries((l.extra ?? []).map((k) => [k, 1])) }).sort({ [l.label]: 1 }).limit(500).lean<Record<string, unknown>[]>();
  return rows.map((r) => ({ value: String(r._id), label: String(r[l.label] ?? r._id), ...Object.fromEntries((l.extra ?? []).map((k) => [k, r[k]])) }));
}
