/**
 * Creates or resets the platform Super Admin for the default tenant.
 * Usage: ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:create-admin
 * Add RESET_MFA=true if the authenticator app was lost: a new one is set up at the next sign-in (with GAUTHENTICATOR=true).
 */
import argon2 from 'argon2';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/environment.js';
import { logger } from '../config/logger.js';
import { TenantModel } from '../modules/tenants/tenant.model.js';
import { RoleModel } from '../modules/roles/role.model.js';
import { UserModel } from '../modules/users/user.model.js';
import { resetMfa } from '../modules/auth/mfa.service.js';
import { nextCode } from '../modules/users/counter.model.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
if (!email || !password || password.length < 12) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD (min 12 characters).');
  process.exit(1);
}

await connectDatabase();
const tenant = await TenantModel.findOne({ slug: env.DEFAULT_TENANT_SLUG });
if (!tenant) throw new Error('Default tenant missing — run `npm run db:seed` first.');

const roles = await RoleModel.find({
  $or: [{ tenantId: null, code: 'SUPER_ADMIN' }, { tenantId: tenant._id, code: 'TENANT_ADMIN' }],
}, { _id: 1 }).lean();

const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
const existing = await UserModel.findOne({ tenantId: tenant._id, email });
if (existing) {
  existing.set({ passwordHash, userType: 'super_admin', roleIds: roles.map((r) => r._id), status: 'active' });
  await existing.save();
  if (process.env.RESET_MFA === 'true') await resetMfa(tenant._id, String(existing._id));
  logger.info({ email }, 'Super Admin updated (password reset)');
} else {
  await UserModel.create({
    tenantId: tenant._id,
    userCode: await nextCode(tenant._id, 'user', 'ADM'),
    name: 'Super Admin',
    email,
    passwordHash,
    authProvider: 'email',
    userType: 'super_admin',
    roleIds: roles.map((r) => r._id),
    isEmailVerified: true,
  });
  logger.info({ email }, 'Super Admin created');
}
await disconnectDatabase();
