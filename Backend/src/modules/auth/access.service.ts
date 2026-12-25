import type { Types } from 'mongoose';
import { UserModel } from '../users/user.model.js';
import { resolveRoles } from './auth.service.js';

/** What an account may do right now, read from its roles instead of the snapshot in the access token. */
export interface LiveAccess { userType: string; roles: string[]; permissions: string[] }

// Short, so a change made on another server instance also applies within seconds.
const TTL_MS = 10_000;
const MAX_ENTRIES = 5_000;
const cache = new Map<string, { value: LiveAccess | null; expiresAt: number }>();
let generation = 0;

/** Current access of an account, or null when it no longer exists or isn't active. */
export async function liveAccess(tenantId: Types.ObjectId, userId: string): Promise<LiveAccess | null> {
  const key = `${tenantId}:${userId}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.value;

  const startedAt = generation;
  const user = await UserModel.findOne({ _id: userId, tenantId, status: 'active' }, { tenantId: 1, userType: 1, roleIds: 1 }).lean();
  const value = user ? { userType: user.userType, ...(await resolveRoles(user)) } : null;
  // Don't keep an answer that was read while a role or user was being changed.
  if (startedAt === generation) {
    if (cache.size >= MAX_ENTRIES) cache.clear();
    cache.set(key, { value, expiresAt: Date.now() + TTL_MS });
  }
  return value;
}

/** Call after a role or user changes, so the new access applies to the next request. */
export function clearAccessCache() {
  generation++;
  cache.clear();
}
