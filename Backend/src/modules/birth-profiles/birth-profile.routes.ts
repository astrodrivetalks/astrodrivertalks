import { Router } from 'express';
import * as ctrl from './birth-profile.controller.js';
import { authenticate } from '../auth/auth.middleware.js';
import { validate } from '../../shared/middleware/validate.js';
import { asyncHandler } from '../../shared/utils/asyncHandler.js';
import { paginationQuery } from '../../shared/utils/pagination.js';
import { createBirthProfileSchema, idParams, updateBirthProfileSchema } from './birth-profile.validation.js';

// Ownership is enforced in the service: every query is scoped to (tenantId, userId).
export const birthProfileRouter = Router();
birthProfileRouter.use(authenticate);
birthProfileRouter.get('/', validate({ query: paginationQuery }), asyncHandler(ctrl.list));
birthProfileRouter.post('/', validate({ body: createBirthProfileSchema }), asyncHandler(ctrl.create));
birthProfileRouter.get('/:id', validate({ params: idParams }), asyncHandler(ctrl.get));
birthProfileRouter.patch('/:id', validate({ params: idParams, body: updateBirthProfileSchema }), asyncHandler(ctrl.update));
birthProfileRouter.delete('/:id', validate({ params: idParams }), asyncHandler(ctrl.remove));
