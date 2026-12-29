import { Schema, model, type InferSchemaType } from 'mongoose';

export const RELATIONSHIPS = ['self', 'spouse', 'partner', 'child', 'father', 'mother', 'sibling', 'grandfather', 'grandmother', 'friend', 'other'] as const;

const birthProfileSchema = new Schema(
  {
    tenantId: { type: Schema.Types.ObjectId, ref: 'Tenant', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    profileName: { type: String, required: true, trim: true },
    relationship: { type: String, enum: RELATIONSHIPS, default: 'self' },
    birthDetails: {
      // Original local values are preserved as given; UTC conversion happens in the calculation pipeline.
      dateOfBirth: { type: String, required: true }, // YYYY-MM-DD (local)
      localTime: { type: String }, // HH:mm[:ss] (local), optional when unknown
      timeZone: { type: String }, // IANA, e.g. Asia/Kolkata; missing when only the name of the place is known
      timeAccuracy: { type: String, enum: ['known', 'approximate', 'unknown'], default: 'known' },
      gender: { type: String, enum: ['male', 'female', 'other', 'undisclosed'], default: 'undisclosed' },
    },
    birthPlace: {
      // Only the name is always there: a place typed in while booking may not be in the list of known cities.
      countryCode: { type: String, uppercase: true },
      state: String,
      city: { type: String, required: true },
      latitude: { type: Number, min: -90, max: 90 },
      longitude: { type: Number, min: -180, max: 180 },
    },
    preferences: {
      astrologySystem: { type: String, enum: ['vedic', 'western'], default: 'vedic' },
      chartStyle: { type: String, enum: ['south_indian', 'north_indian', 'east_indian', 'western'], default: 'south_indian' },
      ayanamsa: { type: String, default: 'lahiri' },
      language: { type: String, default: 'ta' },
    },
    isDefault: { type: Boolean, default: false },
    shareInBookings: Boolean, // ticked in the booking form the last time; missing: ticked if it is the default profile
    deletedAt: Date,
  },
  { timestamps: true, collection: 'birth_profiles' },
);

birthProfileSchema.index(
  { tenantId: 1, userId: 1 },
  { unique: true, partialFilterExpression: { isDefault: true }, name: 'one_default_profile_per_user' },
);
birthProfileSchema.index({ tenantId: 1, userId: 1, deletedAt: 1, createdAt: -1 });

export type BirthProfile = InferSchemaType<typeof birthProfileSchema>;
export const BirthProfileModel = model('BirthProfile', birthProfileSchema);
