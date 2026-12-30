import { env } from './config/environment.js';
import { logger } from './config/logger.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { createApp } from './app.js';
import { syncAstrobot } from './modules/catalog/astrobot.js';
import { attachSessionSockets } from './modules/consultations/session.socket.js';
import { syncMainRoles } from './modules/roles/main-roles.js';
import { syncPermissionCatalog } from './modules/roles/role.model.js';

async function main() {
  await connectDatabase();
  syncPermissionCatalog().then(syncMainRoles).catch((err) => logger.error({ err }, 'Permission catalog sync failed'));
  syncAstrobot().catch((err) => logger.error({ err }, 'Adding AstroBot failed'));
  const server = createApp().listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}${env.API_PREFIX || '/'}`);
  });

  const closeSockets = attachSessionSockets(server);

  const shutdown = (signal: string) => {
    logger.info({ signal }, 'Shutting down');
    closeSockets();
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.fatal({ err }, 'Failed to start');
  process.exit(1);
});
