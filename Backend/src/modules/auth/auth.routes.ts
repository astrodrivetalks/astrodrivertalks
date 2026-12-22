import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import * as ctrl from './auth.controller.js';
import { authenticate } from './auth.middleware.js';
import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { loginSchema, refreshSchema, registerSchema } from './auth.validation.js';

const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });

export const authRouter = Router();
authRouter.post('/register', authLimiter, validate({ body: registerSchema }), asyncHandler(ctrl.register));
authRouter.post('/login', authLimiter, validate({ body: loginSchema }), asyncHandler(ctrl.login));
authRouter.post('/refresh', authLimiter, validate({ body: refreshSchema }), asyncHandler(ctrl.refresh));
authRouter.post('/logout', authenticate, asyncHandler(ctrl.logout));
authRouter.get('/me', authenticate, asyncHandler(ctrl.me));
