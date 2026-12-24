import { Schema, model } from 'mongoose';

/** The gap between a correct password and a finished sign-in: the second step still has to be passed. */
const mfaChallengeSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true }, // sha256 — the raw token is never stored
    setupSecret: String, // encrypted; only when the user is setting up an authenticator
    attempts: { type: Number, default: 0 },
    consumedAt: Date,
    ip: String,
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'mfa_challenges' },
);
mfaChallengeSchema.index({ tokenHash: 1 }, { unique: true });
mfaChallengeSchema.index({ userId: 1, createdAt: -1 });
mfaChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 }); // kept a little longer to count failed attempts

export const MfaChallengeModel = model('MfaChallenge', mfaChallengeSchema);
