import type { Request } from 'express';
import { AppError } from '../../shared/errors/AppError.js';
import { allows } from '../auth/auth.middleware.js';
import { USER_TYPES } from './user.model.js';

/** The account types (tabs of User Management) this person may see. Hidden types can't be opened or changed either. */
export const visibleUserTypes = (req: Request): string[] => USER_TYPES.filter((t) => allows(req.auth!, `USERS_${t.toUpperCase()}.SHOW`));

export function assertTypeVisible(req: Request, userType: string) {
  if (!visibleUserTypes(req).includes(userType)) throw AppError.forbidden(`Your role doesn't include ${userType.replace('_', ' ')} accounts`);
}
