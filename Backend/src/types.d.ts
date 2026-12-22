import type { Types } from 'mongoose';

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
}

declare module 'express-serve-static-core' {
  interface Request {
    tenant?: TenantContext;
    auth?: AuthContext;
  }
}
