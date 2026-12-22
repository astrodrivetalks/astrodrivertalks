import { Schema, model, type InferSchemaType } from 'mongoose';

const tenantSchema = new Schema(
  {
    slug: { type: String, required: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    status: { type: String, enum: ['trial', 'active', 'suspended', 'closed'], default: 'active' },
    domains: [{ type: String, lowercase: true, trim: true }],
    defaults: {
      countryCode: { type: String, default: 'IN' },
      language: { type: String, default: 'ta' },
      currency: { type: String, default: 'INR' },
      timeZone: { type: String, default: 'Asia/Kolkata' },
    },
    supportedLanguages: { type: [String], default: ['ta', 'en'] },
    branding: {
      primaryColor: { type: String, default: '#4B2C83' },
      accentColor: { type: String, default: '#D4A23A' },
      logoUrl: String,
      faviconUrl: String,
    },
  },
  { timestamps: true, collection: 'tenants' },
);

tenantSchema.index({ slug: 1 }, { unique: true });
tenantSchema.index({ domains: 1 }, { unique: true, partialFilterExpression: { 'domains.0': { $exists: true } } });

export type Tenant = InferSchemaType<typeof tenantSchema>;
export const TenantModel = model('Tenant', tenantSchema);
