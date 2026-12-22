import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/environment.js';
import { logger } from '../config/logger.js';
import { TenantModel } from '../modules/tenants/tenant.model.js';
import { RoleModel, syncPermissionCatalog } from '../modules/roles/role.model.js';
import { upgradeLegacy } from '../modules/roles/permission-catalog.js';
import { HouseModel, NakshatraModel, PlanetModel, ZodiacSignModel } from '../modules/astrology-master/master.models.js';
import { ALL_CODES, HOUSES, NAKSHATRAS, PLANETS, TENANT_ROLES, ZODIAC_SIGNS } from './seed-data.js';

// Idempotent: safe to run repeatedly (upserts by stable code).
const upsert = <T extends Record<string, unknown>>(docs: T[], key: keyof T) =>
  docs.map((d) => ({ updateOne: { filter: { [key]: d[key] }, update: { $set: d }, upsert: true } }));

await connectDatabase();

await ZodiacSignModel.bulkWrite(upsert(
  ZODIAC_SIGNS.map(({ ta, ...s }, i) => ({ ...s, order: i + 1, startDegree: i * 30, translations: { en: s.name, ta } })),
  'code',
));
await PlanetModel.bulkWrite(upsert(
  PLANETS.map(({ ta, ...p }, i) => ({ ...p, order: i + 1, translations: { en: p.name, ta } })),
  'code',
));
await NakshatraModel.bulkWrite(upsert(
  NAKSHATRAS.map(({ ta, ...n }) => ({ ...n, translations: { en: n.name, ta } })),
  'code',
));
await HouseModel.bulkWrite(upsert(HOUSES.map((h) => ({ ...h, translations: { en: h.name } })), 'number'));
await syncPermissionCatalog();
logger.info('Master data and permission modules seeded');

const tenant = await TenantModel.findOneAndUpdate(
  { slug: env.DEFAULT_TENANT_SLUG },
  { $setOnInsert: { slug: env.DEFAULT_TENANT_SLUG, name: 'Astro Drive Talks', status: 'active' } },
  { upsert: true, returnDocument: 'after' },
);

await RoleModel.bulkWrite([
  {
    updateOne: {
      filter: { tenantId: null, code: 'SUPER_ADMIN' },
      update: { $set: { name: 'Super Administrator', scope: 'platform', isSystem: true, permissionCodes: ALL_CODES } },
      upsert: true,
    },
  },
  ...TENANT_ROLES.map((r) => ({
    updateOne: {
      filter: { tenantId: tenant._id, code: r.code },
      update: { $set: { ...r, scope: 'tenant', isSystem: true } },
      upsert: true,
    },
  })),
]);
logger.info({ tenant: tenant.slug }, 'Default tenant and roles seeded');

// Custom roles saved with the old MODULE.VIEW / CREATE / EDIT codes → per-menu SHOW / READ / WRITE / DELETE.
let upgraded = 0;
for (const role of await RoleModel.find({ isSystem: false }).lean()) {
  const next = upgradeLegacy(role);
  if (next === role.permissionCodes) continue;
  await RoleModel.updateOne({ _id: role._id }, { $set: { permissionCodes: next, app: role.app ?? 'admin' } });
  upgraded++;
}
logger.info({ upgraded }, 'Custom roles upgraded to module permissions');

await disconnectDatabase();
