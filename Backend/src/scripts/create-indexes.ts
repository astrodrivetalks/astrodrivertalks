import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { logger } from '../config/logger.js';
// Importing these registers every model with mongoose.
import '../modules/admin/resources.js';
import '../modules/auth/session.model.js';
import '../modules/auth/otp.model.js';
import '../modules/auth/mfa.model.js';
import '../modules/consultations/message.model.js';
import '../modules/birth-profiles/birth-profile.model.js';
import '../modules/uploads/upload.model.js';
import '../modules/astrology-master/master.models.js';

await connectDatabase();
for (const name of mongoose.modelNames()) {
  const m = mongoose.model(name);
  await m.createCollection().catch(() => undefined);
  await m.syncIndexes();
  logger.info({ collection: m.collection.collectionName }, 'Indexes synced');
}
await disconnectDatabase();
