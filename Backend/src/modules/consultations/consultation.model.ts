import { Schema, model } from 'mongoose';

export const CONSULTATION_STATUSES = ['requested', 'confirmed', 'in_progress', 'completed', 'cancelled', 'missed', 'refunded'] as const;

const consultationSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    code: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    astrologerId: { type: Schema.Types.ObjectId, ref: 'Astrologer', required: true },
    birthProfileIds: [{ type: Schema.Types.ObjectId, ref: 'BirthProfile' }], // the people whose details the customer shares
    birthProfileId: { type: Schema.Types.ObjectId, ref: 'BirthProfile' }, // bookings from before several could be shared
    type: { type: String, enum: ['chat', 'audio', 'video'], required: true },
    mode: { type: String, enum: ['instant', 'scheduled'], default: 'instant' },
    scheduledAt: Date,
    startedAt: Date,
    endedAt: Date,
    // Live session (see session.service.ts)
    endsAt: Date, // startedAt + durationMinutes
    customerSeenAt: Date,
    astrologerSeenAt: Date,
    ai: Boolean, // with AstroBot (see astrobot.service.ts)
    free: Boolean, // started as the customer's free chat
    freeLeft: Number, // messages the customer can still send for free; removed when they pay
    aiReplyingUntil: Date, // it is writing a reply; free again after this time if the server stopped
    durationMinutes: { type: Number, min: 1, required: true },
    ratePerMinuteMinor: { type: Number, min: 0, required: true }, // for one person
    peopleCount: Number, // people paid for; missing on bookings from before the price depended on it (one)
    amountMinor: { type: Number, min: 0, required: true }, // rate × minutes × people
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: CONSULTATION_STATUSES, default: 'requested' },
    paymentStatus: { type: String, enum: ['unpaid', 'paid', 'refunded', 'partially_refunded'], default: 'unpaid' },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
    notes: String,
    cancellationReason: String,
    // See cancellation.ts: the terms when it was booked, and what was paid back.
    cancellationTerms: { type: new Schema({ feeType: String, feeValue: Number, freeMinutes: Number, taxType: String, taxPercent: Number }, { _id: false }) },
    // `returned`: the provider refused a refund to the payment method, so it went to the wallet.
    refund: { type: new Schema({ destination: { type: String, enum: ['wallet', 'original_method'] }, refundId: { type: Schema.Types.ObjectId, ref: 'Refund' }, returned: Boolean, paidMinor: Number, feeMinor: Number, taxMinor: Number, refundMinor: Number, taxType: String, taxPercent: Number }, { _id: false }) },
  },
  { timestamps: true, collection: 'consultations' },
);
consultationSchema.index({ tenantId: 1, code: 1 }, { unique: true });
consultationSchema.index({ tenantId: 1, customerId: 1, createdAt: -1 });
consultationSchema.index({ tenantId: 1, astrologerId: 1, scheduledAt: 1, status: 1 });
consultationSchema.index({ tenantId: 1, status: 1, createdAt: -1 });

export const ConsultationModel = model('Consultation', consultationSchema);
