import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import { env } from './config/environment.js';
import { logger } from './config/logger.js';
import { errorHandler, notFoundHandler } from './shared/middleware/errorHandler.js';
import { resolveTenant } from './modules/tenants/tenant.middleware.js';
import { auditTrail } from './modules/audit/audit.middleware.js';
import { healthRouter } from './modules/health/health.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { birthProfileRouter } from './modules/birth-profiles/birth-profile.routes.js';
import { masterRouter } from './modules/astrology-master/master.routes.js';
import { adminRouter } from './modules/admin/admin.routes.js';
import { publicRouter } from './modules/public/public.routes.js';
import { customerRouter } from './modules/customer/customer.routes.js';
import { paymentRouter } from './modules/commerce/payment.routes.js';
import { uploadRouter } from './modules/uploads/upload.routes.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
  // Payment providers sign the exact bytes they send, so those are kept for checking.
  app.use(express.json({ limit: '100kb', verify: (req, _res, buf) => { if (req.url?.includes('/payments/')) (req as { rawBody?: Buffer }).rawBody = buf; } }));
  app.use(pinoHttp({ logger, autoLogging: { ignore: (req) => req.url === '/health' } }));

  app.use('/health', healthRouter);
  app.get('/', (_req, res) => {
    res.json({ success: true, data: { service: 'astrodrivetalks-api', status: 'ok', health: '/health' } });
  });

  const api = express.Router();
  api.use(auditTrail); // first, so it sees every module's requests
  api.use('/master', masterRouter); // global reference data, tenant-independent
  api.use(resolveTenant);
  api.use('/auth', authRouter);
  api.use('/birth-profiles', birthProfileRouter);
  api.use('/public', publicRouter);
  api.use('/me', customerRouter);
  api.use('/uploads', uploadRouter);
  api.use('/payments', paymentRouter);
  api.use('/admin', adminRouter);
  app.use(env.API_PREFIX || '/', api);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
