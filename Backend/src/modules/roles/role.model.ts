import { Schema, model, type InferSchemaType } from 'mongoose';

const permissionSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true }, // e.g. BIRTH_PROFILE.VIEW
    module: { type: String, required: true },
    action: {
      type: String,
      required: true,
      enum: ['VIEW', 'CREATE', 'EDIT', 'DELETE', 'APPROVE', 'REJECT', 'EXPORT', 'CONFIGURE', 'MANAGE', 'REFUND', 'PUBLISH'],
    },
    description: String,
  },
  { timestamps: true, collection: 'permissions' },
);
permissionSchema.index({ code: 1 }, { unique: true });

const roleSchema = new Schema(
  {
    // null tenantId = platform-level role (Super Admin etc.)
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', default: null },
    code: { type: String, required: true, uppercase: true, trim: true },
    name: { type: String, required: true },
    description: String,
    scope: { type: String, enum: ['platform', 'tenant'], required: true },
    permissionCodes: { type: [String], default: [] },
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'roles' },
);
roleSchema.index({ tenantId: 1, code: 1 }, { unique: true });

export type Role = InferSchemaType<typeof roleSchema>;
export const PermissionModel = model('Permission', permissionSchema);
export const RoleModel = model('Role', roleSchema);
