import { Schema, model } from 'mongoose';

const tenantRef = { type: Schema.Types.ObjectId, ref: 'Tenant', required: true };
const PUBLISH = { type: String, enum: ['draft', 'in_review', 'published', 'archived'], default: 'draft' };

const horoscopeSchema = new Schema(
  {
    tenantId: tenantRef,
    signCode: { type: String, required: true },
    period: { type: String, enum: ['daily', 'weekly', 'monthly', 'yearly'], default: 'daily' },
    date: { type: String, required: true }, // period start, YYYY-MM-DD
    language: { type: String, default: 'en' },
    content: { overall: String, career: String, finance: String, relationships: String, wellbeing: String },
    ratings: { overall: Number, career: Number, finance: Number, relationships: Number },
    luckyColor: String,
    luckyNumber: Number,
    status: PUBLISH,
  },
  { timestamps: true, collection: 'horoscope_predictions' },
);
horoscopeSchema.index({ tenantId: 1, signCode: 1, period: 1, date: 1, language: 1 }, { unique: true });

const bannerSchema = new Schema(
  {
    tenantId: tenantRef,
    title: { type: String, required: true },
    subtitle: String,
    imageUrl: String,
    ctaLabel: String,
    ctaUrl: String,
    placement: { type: String, enum: ['home_hero', 'home_strip', 'wallet', 'astrologers'], default: 'home_hero' },
    order: { type: Number, default: 1 },
    language: { type: String, default: 'en' },
    startsAt: Date,
    endsAt: Date,
    status: PUBLISH,
  },
  { timestamps: true, collection: 'banners' },
);

const pageSchema = new Schema(
  {
    tenantId: tenantRef,
    slug: { type: String, required: true, lowercase: true },
    title: { type: String, required: true },
    language: { type: String, default: 'en' },
    body: String,
    seoTitle: String,
    seoDescription: String,
    status: PUBLISH,
  },
  { timestamps: true, collection: 'content_pages' },
);
pageSchema.index({ tenantId: 1, slug: 1, language: 1 }, { unique: true });

const faqSchema = new Schema(
  {
    tenantId: tenantRef,
    question: { type: String, required: true },
    answer: { type: String, required: true },
    category: { type: String, default: 'general' },
    language: { type: String, default: 'en' },
    order: { type: Number, default: 1 },
    status: PUBLISH,
  },
  { timestamps: true, collection: 'faqs' },
);

const templateSchema = new Schema(
  {
    tenantId: tenantRef,
    code: { type: String, required: true, uppercase: true }, // e.g. BOOKING_CONFIRMED
    name: { type: String, required: true },
    channel: { type: String, enum: ['email', 'sms', 'whatsapp', 'push', 'in_app'], required: true },
    language: { type: String, default: 'en' },
    subject: String,
    body: { type: String, required: true },
    version: { type: Number, default: 1 },
    status: { type: String, enum: ['draft', 'pending_approval', 'active', 'retired'], default: 'draft' },
  },
  { timestamps: true, collection: 'notification_templates' },
);
templateSchema.index({ tenantId: 1, code: 1, channel: 1, language: 1 }, { unique: true });

export const HoroscopeModel = model('Horoscope', horoscopeSchema);
export const BannerModel = model('Banner', bannerSchema);
export const ContentPageModel = model('ContentPage', pageSchema);
export const FaqModel = model('Faq', faqSchema);
export const NotificationTemplateModel = model('NotificationTemplate', templateSchema);
