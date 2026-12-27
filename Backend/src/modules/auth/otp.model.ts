import { Schema, model } from 'mongoose';

/** One-time codes sent by the platform (email). Phone codes are handled by Firebase. */
const otpSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    channel: { type: String, enum: ['email'], required: true },
    destination: { type: String, required: true, lowercase: true, trim: true },
    purpose: { type: String, enum: ['login'], default: 'login' },
    codeHash: { type: String, required: true }, // HMAC-SHA256, never the code itself
    attempts: { type: Number, default: 0 },
    consumedAt: Date,
    undelivered: Boolean, // development only: the email could not be sent, so it doesn't count towards the resend limits
    ip: String,
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, collection: 'otp_challenges' },
);
otpSchema.index({ tenantId: 1, channel: 1, destination: 1, createdAt: -1 });
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 24 * 3600 }); // keep a day for rate limiting, then purge

export const OtpChallengeModel = model('OtpChallenge', otpSchema);
