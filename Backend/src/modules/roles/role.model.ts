import { Schema, model, type InferSchemaType } from 'mongoose';
import { ACTIONS, ASTROLOGER_KEYS, codes, MODULES, ROLE_APPS } from './permission-catalog.js';

const permissionSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true, trim: true }, // e.g. BIRTH_PROFILE.VIEW
    module: { type: String, required: true },
    action: { type: String, required: true, enum: ACTIONS },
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
    /** Which menus the role's permissions apply to: the admin panel, or the customer website / app. */
    app: { type: String, enum: ROLE_APPS, default: 'admin' },
    permissionCodes: { type: [String], default: [] },
    /** Built-in ("normal") roles are seeded and can't be deleted; custom roles are created by admins. */
    isSystem: { type: Boolean, default: false },
  },
  { timestamps: true, collection: 'roles' },
);
roleSchema.index({ tenantId: 1, code: 1 }, { unique: true });

/** One menu module a role can be granted (see permission-catalog.ts). Synced on startup. */
const permissionModuleSchema = new Schema(
  {
    key: { type: String, required: true, uppercase: true, trim: true },
    app: { type: String, enum: ROLE_APPS, required: true },
    group: { type: String, required: true },
    groupOrder: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
    label: { type: String, required: true },
    icon: String,
    description: String,
    actions: { type: [String], enum: ACTIONS, default: [] },
    parent: String, // set on a tab: the key of its module
    active: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'permission_modules' },
);
permissionModuleSchema.index({ key: 1 }, { unique: true });
permissionModuleSchema.index({ app: 1, groupOrder: 1, order: 1 });

export type Role = InferSchemaType<typeof roleSchema>;
export const PermissionModel = model('Permission', permissionSchema);
export const RoleModel = model('Role', roleSchema);
export const PermissionModuleModel = model('PermissionModule', permissionModuleSchema);

/** Upserts the catalog into `permission_modules` / `permissions` and marks modules no longer in code inactive. */
export async function syncPermissionCatalog() {
  // Astrologer modules added by an update go to the built-in Astrologer role once, the first time they are seen. After that
  // the role is the admin's to change, and no other role is touched. Done first, so a failed sync is retried in full.
  const known = await PermissionModuleModel.distinct('key');
  const added = ASTROLOGER_KEYS.filter((k) => !known.includes(k));
  if (added.length) await RoleModel.updateMany({ code: 'ASTROLOGER', isSystem: true }, { $addToSet: { permissionCodes: { $each: codes(added) } } });

  await PermissionModuleModel.bulkWrite([
    ...MODULES.map((m) => ({ updateOne: { filter: { key: m.key }, update: { $set: { ...m, active: true } }, upsert: true } })),
    { updateMany: { filter: { key: { $nin: MODULES.map((m) => m.key) } }, update: { $set: { active: false } } } },
  ]);
  const perms = MODULES.flatMap((m) => m.actions.map((action) => ({ code: `${m.key}.${action}`, module: m.key, action, description: `${action} ${m.label}` })));
  await PermissionModel.bulkWrite([
    ...perms.map((p) => ({ updateOne: { filter: { code: p.code }, update: { $set: p }, upsert: true } })),
    { deleteMany: { filter: { code: { $nin: perms.map((p) => p.code) } } } },
  ]);
}
