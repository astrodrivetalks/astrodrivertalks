import { Schema, model } from 'mongoose';
import { CRUD, SOURCES } from './audit.catalog.js';

const auditSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant' },

    // Who. Name and roles are copied in, so an entry stays correct after the account is renamed or its role changes.
    actorId: { type: Schema.Types.ObjectId, ref: 'User' },
    actorName: String,
    actorType: String, // customer, astrologer, tenant_staff … or guest
    actorRoles: { type: [String], default: undefined },

    // What
    action: { type: String, required: true }, // e.g. astrologers.update, auth.login
    crud: { type: String, enum: CRUD },
    module: String, // page key from audit.catalog.ts, e.g. ASTROLOGERS
    group: String, // category, e.g. Operations
    resourceType: { type: String, required: true },
    resourceId: String,
    resourceLabel: String,
    /** [{ field, from, to }], see audit.diff.ts for what is hidden. Entries from before this format hold field names only. */
    changes: { type: Schema.Types.Mixed },
    outcome: { type: String, enum: ['success', 'failed'], default: 'success' },
    statusCode: Number,

    // Where
    source: { type: String, enum: SOURCES },
    platform: { type: String, enum: ['web', 'android', 'ios'] },
    page: String, // browser path or mobile screen
    ip: String,
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'audit_logs' },
);
auditSchema.index({ tenantId: 1, createdAt: -1 });
auditSchema.index({ tenantId: 1, resourceType: 1, resourceId: 1, createdAt: -1 });
auditSchema.index({ tenantId: 1, module: 1, createdAt: -1 });
auditSchema.index({ tenantId: 1, source: 1, crud: 1, createdAt: -1 });

export const AuditLogModel = model('AuditLog', auditSchema);
