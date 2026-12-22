import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import { env } from './config/environment.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './shared/middleware/errorHandler.js';
import { resolveTenant } from './modules/tenants/tenant.middleware.js';
import { healthRouter } from './modules/health/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { birthProfileRouter } from './modules/birth-profiles/birth-profile.routes.js';
import { masterRouter } from './modules/astrology-master/master.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  app.use(express.json({ limit: '100kb' }));
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' } }));

  app.use('/health', healthRouter);

  const api = express.Router();
  api.use('/master', masterRouter); // global reference data, tenant-independent
  api.use(resolveTenant);
  api.use('/auth', authRouter);
  api.use('/birth-profiles', birthProfileRouter);
  app.use(env.API_PREFIX, api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
