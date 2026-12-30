import { Schema, model } from 'mongoose';

const sessionSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    refreshTokenHash: { type: String, required: true }, // sha256 — raw token is never stored
    userAgent: String,
    ip: String,
    platform: { type: String, enum: ['web', 'android', 'ios', 'admin', 'api'], default: 'web' },
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    lastUsedAt: Date,
    mfaAt: Date, // when the second step was passed; with GAUTHENTICATOR=true admin access can't be refreshed without it
  },
  { timestamps: true, collection: 'user_sessions' },
);

sessionSchema.index({ refreshTokenHash: 1 }, { unique: true });
sessionSchema.index({ tenantId: 1, userId: 1, revokedAt: 1 });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 }); // TTL cleanup

export const SessionModel = model('UserSession', sessionSchema);
