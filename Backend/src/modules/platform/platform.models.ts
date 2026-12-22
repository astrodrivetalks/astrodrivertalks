import { Schema, model } from 'mongoose';

const planSchema = new Schema(
  {
    code: { type: String, required: true, uppercase: true },
    name: { type: String, required: true },
    description: String,
    priceMinor: { type: Number, min: 0, default: 0 },
    currency: { type: String, default: 'INR' },
    interval: { type: String, enum: ['monthly', 'annual'], default: 'monthly' },
    trialDays: { type: Number, default: 0 },
    features: [String],
    limits: { astrologers: Number, staffUsers: Number, storageGb: Number },
    status: { type: String, enum: ['draft', 'active', 'retired'], default: 'active' },
  },
  { timestamps: true, collection: 'subscription_plans' },
);
planSchema.index({ code: 1 }, { unique: true });

const featureFlagSchema = new Schema(
  {
    key: { type: String, required: true },
    name: { type: String, required: true },
    description: String,
    enabled: { type: Boolean, default: false },
    plans: [String],
    countries: [String],
  },
  { timestamps: true, collection: 'feature_flags' },
);
featureFlagSchema.index({ key: 1 }, { unique: true });

export const SubscriptionPlanModel = model('SubscriptionPlan', planSchema);
export const FeatureFlagModel = model('FeatureFlag', featureFlagSchema);
