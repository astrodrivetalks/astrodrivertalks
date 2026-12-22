import { Schema, model } from 'mongoose';

const STATUS = { type: String, enum: ['draft', 'active', 'inactive'], default: 'active' };
const opts = (collection: string) => ({ timestamps: true, collection });

const regionSchema = new Schema({ code: { type: String, required: true, uppercase: true }, name: { type: String, required: true }, status: STATUS }, opts('regions'));
regionSchema.index({ code: 1 }, { unique: true });

const countrySchema = new Schema(
  {
    isoCode: { type: String, required: true, uppercase: true, minlength: 2, maxlength: 2 },
    name: { type: String, required: true },
    regionCode: String,
    callingCode: String, // e.g. +91
    currencyCode: String,
    languages: [String],
    timeZones: [String],
    launchStatus: { type: String, enum: ['planned', 'configuring', 'live', 'paused'], default: 'planned' },
    status: STATUS,
  },
  opts('countries'),
);
countrySchema.index({ isoCode: 1 }, { unique: true });

const currencySchema = new Schema(
  { code: { type: String, required: true, uppercase: true }, name: { type: String, required: true }, symbol: String, decimals: { type: Number, default: 2 }, status: STATUS },
  opts('currencies'),
);
currencySchema.index({ code: 1 }, { unique: true });

const languageSchema = new Schema(
  { code: { type: String, required: true, lowercase: true }, name: { type: String, required: true }, nativeName: String, rtl: { type: Boolean, default: false }, status: STATUS },
  opts('languages'),
);
languageSchema.index({ code: 1 }, { unique: true });

export const RegionModel = model('Region', regionSchema);
export const CountryModel = model('Country', countrySchema);
export const CurrencyModel = model('Currency', currencySchema);
export const LanguageModel = model('Language', languageSchema);
