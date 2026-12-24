/** Adds category, page, CRUD action and source to audit entries written before those fields existed. Safe to re-run. */
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import { AuditLogModel } from '../modules/audit/audit.model.js';
import { AUDIT_MODULES, CRUD } from '../modules/audit/audit.catalog.js';
import { moduleKey } from '../modules/roles/permission-catalog.js';

await connectDatabase();
const old = { module: { $exists: false } };
let updated = 0;
for (const resourceType of await AuditLogModel.distinct('resourceType', old)) {
  const m = AUDIT_MODULES.find((x) => x.app === 'admin' && x.key === moduleKey(resourceType));
  if (!m) { logger.warn({ resourceType }, 'No page for these entries, skipped'); continue; }
  // Only the admin panel wrote entries back then, so they are all portal entries.
  const set = { module: m.key, group: m.group, source: 'portal', platform: 'web', outcome: 'success' };
  for (const crud of CRUD) updated += (await AuditLogModel.updateMany({ ...old, resourceType, action: `${resourceType}.${crud}` }, { $set: { ...set, crud } })).modifiedCount;
  updated += (await AuditLogModel.updateMany({ ...old, resourceType, action: `${resourceType}.reply` }, { $set: { ...set, crud: 'update' } })).modifiedCount;
}
logger.info({ updated }, 'Audit entries updated');
await disconnectDatabase();
