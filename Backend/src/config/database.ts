import mongoose from 'mongoose';
import { env } from './environment.js';
import { logger } from './logger.js';

mongoose.set('strictQuery', true);

export async function connectDatabase(): Promise<typeof mongoose> {
  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
  mongoose.connection.on('error', (err) => logger.error({ err }, 'MongoDB error'));

  const conn = await mongoose.connect(env.MONGODB_URI, {
    dbName: env.MONGODB_DB_NAME,
    maxPoolSize: 20,
    serverSelectionTimeoutMS: 10_000,
    // Indexes are created explicitly via `npm run db:indexes`, not on every boot.
    autoIndex: false,
  });
  logger.info({ db: env.MONGODB_DB_NAME }, 'MongoDB connected');
  return conn;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
