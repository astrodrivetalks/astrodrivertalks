import { Schema, model } from 'mongoose';

// Global (platform-level) reference data: shared by all tenants, seeded & versioned.
const translations = { type: Map, of: String, default: {} };

const zodiacSignSchema = new Schema(
  {
    code: { type: String, required: true },
    order: { type: Number, required: true },
    name: { type: String, required: true },
    westernName: String,
    translations,
    element: { type: String, enum: ['fire', 'earth', 'air', 'water'] },
    lordCode: String,
    startDegree: Number,
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'zodiac_signs' },
);
zodiacSignSchema.index({ code: 1 }, { unique: true });

const planetSchema = new Schema(
  {
    code: { type: String, required: true },
    order: { type: Number, required: true },
    name: { type: String, required: true },
    abbreviation: String,
    translations,
    isShadow: { type: Boolean, default: false }, // Rahu/Ketu
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'planets' },
);
planetSchema.index({ code: 1 }, { unique: true });

const nakshatraSchema = new Schema(
  {
    code: { type: String, required: true },
    number: { type: Number, required: true },
    name: { type: String, required: true },
    translations,
    lordCode: { type: String, required: true },
    rasiCodes: [String], // signs this nakshatra spans
    startDegree: Number,
    endDegree: Number,
    padaCount: { type: Number, default: 4 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'nakshatras' },
);
nakshatraSchema.index({ code: 1 }, { unique: true });
nakshatraSchema.index({ number: 1 }, { unique: true });

const houseSchema = new Schema(
  {
    number: { type: Number, required: true, min: 1, max: 12 },
    name: { type: String, required: true },
    translations,
    significations: [String],
  },
  { timestamps: true, collection: 'houses' },
);
houseSchema.index({ number: 1 }, { unique: true });

export const ZodiacSignModel = model('ZodiacSign', zodiacSignSchema);
export const PlanetModel = model('Planet', planetSchema);
export const NakshatraModel = model('Nakshatra', nakshatraSchema);
export const HouseModel = model('House', houseSchema);
