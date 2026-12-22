import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/environment.js';
import { logger } from '../config/logger.js';
import { TenantModel } from '../modules/tenants/tenant.model.js';
import { PermissionModel, RoleModel } from '../modules/roles/role.model.js';
import { HouseModel, NakshatraModel, PlanetModel, ZodiacSignModel } from '../modules/astrology-master/master.models.js';
import { HOUSES, NAKSHATRAS, PERMISSIONS, PLANETS, TENANT_ROLES, ZODIAC_SIGNS } from './seed-data.js';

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
await PermissionModel.bulkWrite(upsert(PERMISSIONS, 'code'));
logger.info('Master data and permissions seeded');

const tenant = await TenantModel.findOneAndUpdate(
  { slug: env.DEFAULT_TENANT_SLUG },
  { $setOnInsert: { slug: env.DEFAULT_TENANT_SLUG, name: 'Astro Drive Talks', status: 'active' } },
  { upsert: true, returnDocument: 'after' },
);

await RoleModel.bulkWrite([
  {
    updateOne: {
      filter: { tenantId: null, code: 'SUPER_ADMIN' },
      update: { $set: { name: 'Super Administrator', scope: 'platform', isSystem: true, permissionCodes: PERMISSIONS.map((p) => p.code) } },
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

await disconnectDatabase();
