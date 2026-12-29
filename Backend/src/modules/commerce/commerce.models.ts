import { Schema, model } from 'mongoose';

const tenantRef = { type: Schema.Types.ObjectId, ref: 'Tenant', required: true };
const minor = { type: Number, default: 0 };

const walletSchema = new Schema(
  {
    tenantId: tenantRef,
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    currency: { type: String, default: 'INR' },
    balanceMinor: { type: Number, default: 0, min: 0 }, // cash balance
    bonusMinor: { type: Number, default: 0, min: 0 }, // promotional balance (spent first)
    status: { type: String, enum: ['active', 'frozen'], default: 'active' },
  },
  { timestamps: true, collection: 'wallet_accounts' },
);
walletSchema.index({ tenantId: 1, userId: 1, currency: 1 }, { unique: true });

// Immutable: entries are only ever inserted; corrections use compensating entries.
const ledgerSchema = new Schema(
  {
    tenantId: tenantRef,
    walletId: { type: Schema.Types.ObjectId, ref: 'WalletAccount', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    direction: { type: String, enum: ['credit', 'debit'], required: true },
    category: { type: String, enum: ['recharge', 'consultation', 'refund', 'bonus', 'adjustment', 'reversal'], required: true },
    balanceType: { type: String, enum: ['cash', 'bonus'], default: 'cash' },
    amountMinor: { type: Number, required: true, min: 1 },
    balanceAfterMinor: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    referenceType: String,
    referenceId: String,
    description: String,
    idempotencyKey: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: 'wallet_ledger' },
);
ledgerSchema.index({ tenantId: 1, idempotencyKey: 1, balanceType: 1 }, { unique: true });
ledgerSchema.index({ tenantId: 1, userId: 1, createdAt: -1 });

export const TRANSACTION_STATUSES = ['created', 'pending', 'successful', 'failed', 'cancelled', 'refund_pending', 'refunded', 'partially_refunded', 'disputed', 'reconciliation_required'] as const;

const transactionSchema = new Schema(
  {
    tenantId: tenantRef,
    code: { type: String, required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    astrologerId: { type: Schema.Types.ObjectId, ref: 'Astrologer' },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation' },
    type: { type: String, enum: ['wallet_recharge', 'consultation_payment', 'subscription_payment', 'refund', 'payout', 'adjustment'], required: true },
    grossMinor: minor,
    discountMinor: minor,
    taxMinor: minor,
    netMinor: minor,
    currency: { type: String, default: 'INR' },
    promoCode: String,
    bonusMinor: minor, // promo credit given with a recharge
    provider: String, // razorpay | stripe | wallet | demo
    environment: { type: String, enum: ['sandbox', 'production'] }, // of the provider, when paid
    providerRef: String, // razorpay: the order; stripe: the checkout session
    paymentRef: String, // razorpay: the payment; stripe: the payment intent
    method: String, // upi | card | netbanking | wallet
    status: { type: String, enum: TRANSACTION_STATUSES, default: 'created' },
    // A direct payment for a session (see consultations/purchase.service.ts).
    purchase: Schema.Types.Mixed,
    purchaseStatus: { type: String, enum: ['pending', 'done', 'failed'] },
    purchaseError: String,
    failureReason: String,
    platform: { type: String, enum: ['web', 'android', 'ios', 'admin', 'api', 'system'], default: 'web' },
    idempotencyKey: String,
  },
  { timestamps: true, collection: 'transactions' },
);
transactionSchema.index({ tenantId: 1, code: 1 }, { unique: true });
transactionSchema.index({ tenantId: 1, userId: 1, createdAt: -1 });
transactionSchema.index({ tenantId: 1, status: 1, type: 1, createdAt: -1 });
transactionSchema.index({ tenantId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } });

const refundSchema = new Schema(
  {
    tenantId: tenantRef,
    code: { type: String, required: true },
    transactionId: { type: Schema.Types.ObjectId, ref: 'Transaction' },
    consultationId: { type: Schema.Types.ObjectId, ref: 'Consultation' },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    amountMinor: { type: Number, min: 1, required: true },
    currency: { type: String, default: 'INR' },
    reason: { type: String, enum: ['astrologer_unavailable', 'astrologer_no_show', 'technical_failure', 'duplicate_payment', 'incorrect_charge', 'service_not_delivered', 'complaint_upheld', 'other'], default: 'other' },
    destination: { type: String, enum: ['wallet', 'original_method'], default: 'wallet' },
    status: { type: String, enum: ['requested', 'under_review', 'approved', 'rejected', 'processing', 'completed', 'failed'], default: 'requested' },
    notes: String,
    providerRef: String, // the refund at Razorpay or Stripe
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true, collection: 'refunds' },
);
refundSchema.index({ tenantId: 1, code: 1 }, { unique: true });
refundSchema.index({ tenantId: 1, status: 1, createdAt: -1 });

const payoutSchema = new Schema(
  {
    tenantId: tenantRef,
    code: { type: String, required: true },
    astrologerId: { type: Schema.Types.ObjectId, ref: 'Astrologer', required: true },
    periodFrom: String,
    periodTo: String,
    grossMinor: minor,
    commissionMinor: minor,
    taxWithheldMinor: minor,
    netMinor: minor,
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['pending', 'approved', 'processing', 'paid', 'failed', 'on_hold'], default: 'pending' },
    reference: String,
  },
  { timestamps: true, collection: 'payouts' },
);
payoutSchema.index({ tenantId: 1, code: 1 }, { unique: true });

const providerSchema = new Schema(
  {
    tenantId: tenantRef,
    name: { type: String, required: true },
    provider: { type: String, enum: ['razorpay', 'cashfree', 'stripe', 'paypal', 'other'], required: true },
    environment: { type: String, enum: ['sandbox', 'production'], default: 'sandbox' },
    countries: [String],
    currencies: [String],
    methods: [String],
    priority: { type: Number, default: 1 },
    merchantId: String,
    // Only a note of where the keys are kept — never the secret itself. The keys are read from the backend's settings.
    secretRef: String,
    supportsRefunds: { type: Boolean, default: true },
    supportsRecurring: { type: Boolean, default: false },
    // Set by checkProvider on every save.
    health: { type: String, enum: ['unknown', 'healthy', 'degraded', 'down'], default: 'unknown' },
    status: { type: String, enum: ['draft', 'active', 'paused', 'disabled'], default: 'draft' },
  },
  { timestamps: true, collection: 'payment_providers' },
);

const taxRuleSchema = new Schema(
  {
    tenantId: tenantRef,
    name: { type: String, required: true },
    countryCode: { type: String, required: true, uppercase: true },
    jurisdiction: String, // state / UT where relevant
    taxType: { type: String, enum: ['GST', 'VAT', 'SALES_TAX', 'WITHHOLDING', 'OTHER'], default: 'GST' },
    ratePercent: { type: Number, min: 0, max: 100, required: true },
    inclusive: { type: Boolean, default: true },
    serviceCategory: String,
    effectiveFrom: String,
    effectiveTo: String,
    status: { type: String, enum: ['draft', 'pending_review', 'active', 'retired'], default: 'draft' },
  },
  { timestamps: true, collection: 'tax_rules' },
);

export const WalletAccountModel = model('WalletAccount', walletSchema);
export const WalletLedgerModel = model('WalletLedger', ledgerSchema);
export const TransactionModel = model('Transaction', transactionSchema);
export const RefundModel = model('Refund', refundSchema);
export const PayoutModel = model('Payout', payoutSchema);
export const PaymentProviderModel = model('PaymentProvider', providerSchema);
export const TaxRuleModel = model('TaxRule', taxRuleSchema);
