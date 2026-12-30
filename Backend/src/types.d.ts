import type { Types } from 'mongoose';
import type { AuditDetail } from './modules/audit/audit.middleware.js';

export interface TenantContext {
  id: Types.ObjectId;
  slug: string;
  name: string;
}

export interface AuthContext {
  userId: string;
  tenantId: string;
  userType: string;
  roles: string[];
  permissions: string[];
  sessionId: string;
  /** The session passed the authenticator step; admin access needs it when GAUTHENTICATOR=true. */
  mfa: boolean;
}

declare module 'express-serve-static-core' {
  interface Request {
    tenant?: TenantContext;
    auth?: AuthContext;
    audit?: AuditDetail;
  }
}
