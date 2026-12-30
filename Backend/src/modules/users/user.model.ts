import { Schema, model, type InferSchemaType } from 'mongoose';

export const USER_TYPES = ['customer', 'astrologer', 'tenant_staff', 'tenant_admin', 'super_admin'] as const;

const userSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    userCode: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    mobile: { type: String, trim: true }, // E.164, e.g. +919876543210
    photoUrl: String, // see uploads/photo.service.ts
    passwordHash: { type: String, select: false },
    firebaseUid: { type: String }, // set when the mobile was verified with Firebase phone auth
    authProvider: { type: String, enum: ['email', 'mobile', 'google', 'apple'], default: 'email' },
    userType: { type: String, enum: USER_TYPES, default: 'customer' },
    roleIds: [{ type: Schema.Types.ObjectId, ref: 'Role' }],
    status: { type: String, enum: ['active', 'pending', 'suspended', 'deleted'], default: 'active' },
    isEmailVerified: { type: Boolean, default: false },
    isMobileVerified: { type: Boolean, default: false },
    preferences: {
      language: { type: String, default: 'ta' },
      currency: { type: String, default: 'INR' },
      timeZone: { type: String, default: 'Asia/Kolkata' },
    },
    lastLoginAt: Date,
    aiFreeUsedAt: Date, // booked the free chat with AstroBot
    freeChatUsedAt: Date, // booked the free chat with a human astrologer
    // Authenticator app (see auth/mfa.service.ts). Only mfaEnabledAt is ever returned by the API.
    mfaEnabledAt: Date,
    mfaSecret: { type: String, select: false }, // encrypted
    mfaLastStep: { type: Number, select: false }, // last accepted time step, so a code works once
    mfaRecoveryHashes: { type: [String], select: false, default: undefined },
  },
  {
    timestamps: true,
    collection: 'users',
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret.passwordHash;
        delete ret.mfaSecret;
        delete ret.mfaLastStep;
        delete ret.mfaRecoveryHashes;
        delete ret.__v;
        return ret;
      },
    },
  },
);

// Tenant-scoped uniqueness (a person may be a customer of two different tenants).
userSchema.index({ tenantId: 1, email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
userSchema.index({ tenantId: 1, mobile: 1 }, { unique: true, partialFilterExpression: { mobile: { $type: 'string' } } });
userSchema.index({ tenantId: 1, userCode: 1 }, { unique: true });
userSchema.index({ tenantId: 1, firebaseUid: 1 }, { unique: true, partialFilterExpression: { firebaseUid: { $type: 'string' } } });
userSchema.index({ tenantId: 1, userType: 1, status: 1, createdAt: -1 });

export type User = InferSchemaType<typeof userSchema>;
export const UserModel = model('User', userSchema);
