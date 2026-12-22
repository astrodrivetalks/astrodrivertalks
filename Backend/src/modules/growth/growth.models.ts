import { Schema, model } from 'mongoose';

const tenantRef = { type: Schema.Types.ObjectId, ref: 'Tenant', required: true };

const promoSchema = new Schema(
  {
    tenantId: tenantRef,
    code: { type: String, required: true, uppercase: true, trim: true },
    description: String,
    discountType: { type: String, enum: ['percent', 'fixed'], required: true },
    value: { type: Number, min: 0, required: true }, // percent (0-100) or minor units
    maxDiscountMinor: Number,
    minOrderMinor: { type: Number, default: 0 },
    appliesTo: { type: [String], default: ['wallet_recharge'] },
    newCustomersOnly: { type: Boolean, default: false },
    startsAt: Date,
    endsAt: Date,
    totalLimit: Number,
    perCustomerLimit: { type: Number, default: 1 },
    usedCount: { type: Number, default: 0 },
    fundedBy: { type: String, enum: ['platform', 'tenant', 'shared'], default: 'tenant' },
    status: { type: String, enum: ['draft', 'scheduled', 'active', 'paused', 'expired', 'exhausted', 'revoked'], default: 'draft' },
  },
  { timestamps: true, collection: 'promo_codes' },
);
promoSchema.index({ tenantId: 1, code: 1 }, { unique: true });

const campaignSchema = new Schema(
  {
    tenantId: tenantRef,
    name: { type: String, required: true },
    objective: { type: String, enum: ['welcome', 'first_consultation', 'festival', 'recharge', 'win_back', 'referral', 'astrologer_promotion', 'other'], default: 'other' },
    channels: [String],
    audience: String,
    promoCode: String,
    startsAt: Date,
    endsAt: Date,
    budgetMinor: Number,
    spentMinor: { type: Number, default: 0 },
    status: { type: String, enum: ['draft', 'scheduled', 'active', 'paused', 'ended'], default: 'draft' },
  },
  { timestamps: true, collection: 'campaigns' },
);

const cancellationPolicySchema = new Schema(
  {
    tenantId: tenantRef,
    name: { type: String, required: true },
    description: String,
    appliesTo: [String], // chat | audio | video | scheduled
    freeCancellationMinutes: { type: Number, default: 60 },
    feeType: { type: String, enum: ['none', 'percent', 'fixed'], default: 'percent' },
    feeValue: { type: Number, default: 0 },
    astrologerNoShowRemedy: { type: String, enum: ['full_refund', 'wallet_credit', 'reschedule'], default: 'full_refund' },
    refundDestination: { type: String, enum: ['wallet', 'original_method'], default: 'wallet' },
    effectiveFrom: String,
    status: { type: String, enum: ['draft', 'active', 'retired'], default: 'draft' },
  },
  { timestamps: true, collection: 'cancellation_policies' },
);

const loyaltyTierSchema = new Schema(
  {
    tenantId: tenantRef,
    name: { type: String, required: true },
    order: { type: Number, default: 1 },
    minPoints: { type: Number, default: 0 },
    earnRatePerHundredMinor: { type: Number, default: 1 }, // points per ₹1
    benefits: [String],
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  },
  { timestamps: true, collection: 'loyalty_tiers' },
);

export const PromoCodeModel = model('PromoCode', promoSchema);
export const CampaignModel = model('Campaign', campaignSchema);
export const CancellationPolicyModel = model('CancellationPolicy', cancellationPolicySchema);
export const LoyaltyTierModel = model('LoyaltyTier', loyaltyTierSchema);
