import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
import { TenantModel } from '../modules/tenants/tenant.model.js';
import { PermissionModel, RoleModel } from '../modules/roles/role.model.js';
import { UserModel } from '../modules/users/user.model.js';
import { CounterModel } from '../modules/users/counter.model.js';
import { SessionModel } from '../modules/auth/session.model.js';
import { BirthProfileModel } from '../modules/birth-profiles/birth-profile.model.js';
import { HouseModel, NakshatraModel, PlanetModel, ZodiacSignModel } from '../modules/astrology-master/master.models.js';

const models = [
  TenantModel, PermissionModel, RoleModel, UserModel, CounterModel, SessionModel,
  BirthProfileModel, ZodiacSignModel, PlanetModel, NakshatraModel, HouseModel,
];

await connectDatabase();
for (const m of models) {
  await m.createCollection().catch(() => undefined); // already exists
  await m.syncIndexes();
  logger.info({ collection: m.collection.collectionName }, 'Indexes synced');
}
await disconnectDatabase();
