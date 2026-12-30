import { Schema, model } from 'mongoose';

const tenantRef = { type: Schema.Types.ObjectId, ref: 'Tenant', required: true };
const rate = { type: Number, min: 0, default: 0 }; // minor units per minute

const astrologerSchema = new Schema(
  {
    tenantId: tenantRef,
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    code: String,
    displayName: { type: String, required: true, trim: true },
    // Private contact details: left out of every query unless asked for, and only a Super Admin gets them (see resources.ts).
    phone: { type: String, trim: true, select: false },
    email: { type: String, trim: true, lowercase: true, select: false },
    slug: { type: String, required: true, lowercase: true, trim: true },
    isAi: { type: Boolean, default: false }, // AstroBot: answered by consultations/astrobot.service.ts. Set by catalog/astrobot.ts only.
    freeChat: { type: Boolean, default: false }, // "I am Ok to chat free": customers can use their free chats here (see consultation.service.ts)
    photoUrl: String,
    headline: String,
    bio: String,
    gender: { type: String, enum: ['male', 'female', 'other', 'undisclosed'], default: 'undisclosed' },
    experienceYears: { type: Number, min: 0, default: 0 },
    languages: [String],
    specializations: [String], // vedic, kp, numerology, tarot, vastu, palmistry, prashna
    city: String,
    countryCode: { type: String, default: 'IN' },
    rates: { chat: rate, audio: rate, video: rate },
    currency: { type: String, default: 'INR' },
    availability: { chat: { type: Boolean, default: true }, audio: { type: Boolean, default: true }, video: { type: Boolean, default: false } },
    isOnline: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    commissionPercent: { type: Number, min: 0, max: 100, default: 30 },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, default: 0 },
    consultationCount: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended'], default: 'pending' },
    kycStatus: { type: String, enum: ['not_submitted', 'submitted', 'verified', 'rejected', 'expired'], default: 'not_submitted' },
    kycNotes: String,
  },
  { timestamps: true, collection: 'astrologers' },
);
astrologerSchema.index({ tenantId: 1, slug: 1 }, { unique: true });
astrologerSchema.index({ tenantId: 1, status: 1, isOnline: -1, rating: -1 });

const serviceSchema = new Schema(
  {
    tenantId: tenantRef,
    code: { type: String, required: true, uppercase: true },
    name: { type: String, required: true },
    description: String,
    category: { type: String, enum: ['consultation', 'report', 'kundli', 'matching', 'remedy', 'other'], default: 'consultation' },
    priceMinor: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: 'INR' },
    durationMinutes: Number,
    status: { type: String, enum: ['draft', 'active', 'inactive'], default: 'active' },
  },
  { timestamps: true, collection: 'astrology_services' },
);
serviceSchema.index({ tenantId: 1, code: 1 }, { unique: true });

const reviewSchema = new Schema(
  {
    tenantId: tenantRef,
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation' },
    astrologerId: { type: Schema.Types.ObjectId, ref: 'Astrologer', required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    customerName: String,
    rating: { type: Number, min: 1, max: 5, required: true },
    comment: String,
    status: { type: String, enum: ['published', 'hidden', 'flagged'], default: 'published' },
  },
  { timestamps: true, collection: 'consultation_reviews' },
);
reviewSchema.index({ tenantId: 1, astrologerId: 1, createdAt: -1 });
reviewSchema.index({ consultationId: 1 }, { unique: true, partialFilterExpression: { consultationId: { $exists: true } } });

export const AstrologerModel = model('Astrologer', astrologerSchema);
export const AstrologyServiceModel = model('AstrologyService', serviceSchema);
export const ReviewModel = model('Review', reviewSchema);
