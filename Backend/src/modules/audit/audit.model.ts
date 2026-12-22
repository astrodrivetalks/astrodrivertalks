import { Schema, model, type Types } from 'mongoose';
import { logger } from '../../config/logger.js';

const auditSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant' },
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorType: String,
    action: { type: String, required: true }, // e.g. astrologers.update
    resourceType: { type: String, required: true },
    resourceId: String,
    summary: String,
    changes: { type: Schema.Types.Mixed }, // field names only — never secrets/PII values
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'audit_logs' },
);
auditSchema.index({ tenantId: 1, createdAt: -1 });
auditSchema.index({ tenantId: 1, resourceType: 1, resourceId: 1, createdAt: -1 });

export const AuditLogModel = model('AuditLog', auditSchema);

export function audit(entry: {
  tenantId?: Types.ObjectId | string;
  actorId?: string;
  actorType?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  summary?: string;
  changes?: unknown;
  ip?: string;
}) {
  // Fire-and-forget: auditing must never break the business operation.
  AuditLogModel.create(entry).catch((err) => logger.error({ err }, 'Audit write failed'));
}
