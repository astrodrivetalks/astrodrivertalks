/**
 * Demo data for local development: astrologers, services, horoscopes, content, promos, finance settings,
 * a demo customer and sample consultations/transactions so the dashboards have something to show.
 * Idempotent (upserts by stable keys). NEVER run against production.
 *
 * Usage: DEMO_CUSTOMER_PASSWORD=... npm run db:seed-demo
 */
import argon2 from 'argon2';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { env } from '../config/environment.js';
import { logger } from '../config/logger.js';
import { TenantModel } from '../modules/tenants/tenant.model.js';
import { RoleModel } from '../modules/roles/role.model.js';
import { UserModel } from '../modules/users/user.model.js';
import { nextCode } from '../modules/users/counter.model.js';
import { AstrologerModel, AstrologyServiceModel, ReviewModel } from '../modules/catalog/catalog.models.js';
import { BannerModel, FaqModel, HoroscopeModel, NotificationTemplateModel, ContentPageModel } from '../modules/content/content.models.js';
import { CampaignModel, CancellationPolicyModel, LoyaltyTierModel, PromoCodeModel } from '../modules/growth/growth.models.js';
import { PaymentProviderModel, RefundModel, TaxRuleModel, TransactionModel } from '../modules/commerce/commerce.models.js';
import { ConsultationModel } from '../modules/consultations/consultation.model.js';
import { CountryModel, CurrencyModel, LanguageModel, RegionModel } from '../modules/geography/geography.models.js';
import { FeatureFlagModel, SubscriptionPlanModel } from '../modules/platform/platform.models.js';
import { SupportTicketModel } from '../modules/support/ticket.model.js';
import { credit, withTransaction } from '../modules/commerce/wallet.service.js';
import { ZODIAC_SIGNS } from './seed-data.js';

if (env.NODE_ENV === 'production') throw new Error('Refusing to seed demo data in production');

await connectDatabase();
const tenant = await TenantModel.findOne({ slug: env.DEFAULT_TENANT_SLUG });
if (!tenant) throw new Error('Run `npm run db:seed` first');
const tenantId = tenant._id;
const up = async (model: { updateOne: Function }, filter: object, doc: object) =>
  model.updateOne(filter, { $setOnInsert: doc }, { upsert: true });

// ── Platform & geography ──
for (const r of [{ code: 'APAC', name: 'Asia Pacific' }, { code: 'MEA', name: 'Middle East & Africa' }, { code: 'EU', name: 'Europe' }, { code: 'NA', name: 'North America' }])
  await up(RegionModel, { code: r.code }, { ...r, status: 'active' });
for (const c of [
  { isoCode: 'IN', name: 'India', regionCode: 'APAC', callingCode: '+91', currencyCode: 'INR', languages: ['ta', 'en', 'hi', 'te', 'ml', 'kn'], timeZones: ['Asia/Kolkata'], launchStatus: 'live' },
  { isoCode: 'SG', name: 'Singapore', regionCode: 'APAC', callingCode: '+65', currencyCode: 'SGD', languages: ['en', 'ta'], timeZones: ['Asia/Singapore'], launchStatus: 'configuring' },
  { isoCode: 'MY', name: 'Malaysia', regionCode: 'APAC', callingCode: '+60', currencyCode: 'MYR', languages: ['en', 'ta', 'ms'], timeZones: ['Asia/Kuala_Lumpur'], launchStatus: 'planned' },
  { isoCode: 'AE', name: 'United Arab Emirates', regionCode: 'MEA', callingCode: '+971', currencyCode: 'AED', languages: ['en', 'ar', 'ta'], timeZones: ['Asia/Dubai'], launchStatus: 'planned' },
  { isoCode: 'GB', name: 'United Kingdom', regionCode: 'EU', callingCode: '+44', currencyCode: 'GBP', languages: ['en', 'ta'], timeZones: ['Europe/London'], launchStatus: 'planned' },
  { isoCode: 'US', name: 'United States', regionCode: 'NA', callingCode: '+1', currencyCode: 'USD', languages: ['en'], timeZones: ['America/New_York', 'America/Chicago', 'America/Los_Angeles'], launchStatus: 'planned' },
]) await up(CountryModel, { isoCode: c.isoCode }, { ...c, status: 'active' });
for (const c of [['INR', 'Indian Rupee', '₹'], ['SGD', 'Singapore Dollar', 'S$'], ['MYR', 'Malaysian Ringgit', 'RM'], ['AED', 'UAE Dirham', 'د.إ'], ['GBP', 'Pound Sterling', '£'], ['USD', 'US Dollar', '$']])
  await up(CurrencyModel, { code: c[0] }, { code: c[0], name: c[1], symbol: c[2], decimals: 2, status: 'active' });
for (const l of [['ta', 'Tamil', 'தமிழ்'], ['en', 'English', 'English'], ['hi', 'Hindi', 'हिन्दी'], ['te', 'Telugu', 'తెలుగు'], ['ml', 'Malayalam', 'മലയാളം'], ['kn', 'Kannada', 'ಕನ್ನಡ'], ['ar', 'Arabic', 'العربية', true]] as const)
  await up(LanguageModel, { code: l[0] }, { code: l[0], name: l[1], nativeName: l[2], rtl: l[3] ?? false, status: 'active' });
for (const p of [
  { code: 'TRIAL', name: 'Free Trial', priceMinor: 0, trialDays: 14, features: ['chat', 'horoscope'], limits: { astrologers: 3, staffUsers: 2, storageGb: 1 } },
  { code: 'BASIC', name: 'Basic', priceMinor: 499900, features: ['chat', 'horoscope', 'kundli', 'wallet'], limits: { astrologers: 15, staffUsers: 5, storageGb: 10 } },
  { code: 'PRO', name: 'Professional', priceMinor: 1499900, features: ['chat', 'audio', 'horoscope', 'kundli', 'wallet', 'promotions', 'analytics'], limits: { astrologers: 75, staffUsers: 20, storageGb: 100 } },
  { code: 'ENTERPRISE', name: 'Enterprise', priceMinor: 4999900, features: ['all'], limits: { astrologers: 1000, staffUsers: 200, storageGb: 1000 } },
]) await up(SubscriptionPlanModel, { code: p.code }, { ...p, currency: 'INR', interval: 'monthly', status: 'active' });
for (const f of [
  { key: 'video_consultation', name: 'Video consultations', enabled: false, plans: ['PRO', 'ENTERPRISE'] },
  { key: 'ai_astrology', name: 'AI astrology assistant', enabled: false, plans: ['ENTERPRISE'] },
  { key: 'loyalty_programme', name: 'Loyalty programme', enabled: true, plans: ['PRO', 'ENTERPRISE'] },
  { key: 'whatsapp_notifications', name: 'WhatsApp notifications', enabled: false, plans: ['PRO', 'ENTERPRISE'] },
]) await up(FeatureFlagModel, { key: f.key }, f);

// ── Astrologers (fictional demo profiles) ──
const ASTROLOGERS = [
  { displayName: 'Acharya Ramanathan', slug: 'acharya-ramanathan', gender: 'male', experienceYears: 22, city: 'Madurai', languages: ['ta', 'en'], specializations: ['vedic', 'marriage', 'career'], rates: { chat: 2500, audio: 3500, video: 5000 }, isOnline: true, featured: true, rating: 4.9, reviewCount: 412, consultationCount: 3120, headline: 'Vedic astrology & marriage matching specialist' },
  { displayName: 'Dr. Meenakshi Sundaram', slug: 'meenakshi-sundaram', gender: 'female', experienceYears: 15, city: 'Chennai', languages: ['ta', 'en', 'te'], specializations: ['kp', 'career', 'finance'], rates: { chat: 3000, audio: 4000, video: 6000 }, isOnline: true, featured: true, rating: 4.8, reviewCount: 287, consultationCount: 1890, headline: 'KP system expert for career and finance' },
  { displayName: 'Pandit Vishwanath Iyer', slug: 'vishwanath-iyer', gender: 'male', experienceYears: 30, city: 'Kumbakonam', languages: ['ta', 'en', 'hi'], specializations: ['vedic', 'remedies', 'muhurtham'], rates: { chat: 4000, audio: 5500, video: 8000 }, isOnline: false, featured: true, rating: 4.9, reviewCount: 640, consultationCount: 5210, headline: 'Muhurtham and remedies with three decades of practice' },
  { displayName: 'Lakshmi Narayanan', slug: 'lakshmi-narayanan', gender: 'female', experienceYears: 9, city: 'Coimbatore', languages: ['ta', 'en'], specializations: ['numerology', 'tarot'], rates: { chat: 1500, audio: 2200, video: 0 }, isOnline: true, featured: false, rating: 4.6, reviewCount: 134, consultationCount: 760, headline: 'Numerology & tarot for everyday decisions' },
  { displayName: 'Guru Senthil Kumar', slug: 'senthil-kumar', gender: 'male', experienceYears: 12, city: 'Tiruchirappalli', languages: ['ta'], specializations: ['vedic', 'health', 'family'], rates: { chat: 2000, audio: 3000, video: 0 }, isOnline: false, featured: false, rating: 4.7, reviewCount: 201, consultationCount: 1240, headline: 'Family and health guidance through Vedic charts' },
  { displayName: 'Priya Venkatesh', slug: 'priya-venkatesh', gender: 'female', experienceYears: 7, city: 'Bengaluru', languages: ['ta', 'en', 'kn'], specializations: ['vastu', 'palmistry'], rates: { chat: 1800, audio: 2500, video: 3500 }, isOnline: true, featured: false, rating: 4.5, reviewCount: 98, consultationCount: 520, headline: 'Vastu consultations for home and business' },
  { displayName: 'Shri Ganesh Bhattar', slug: 'ganesh-bhattar', gender: 'male', experienceYears: 18, city: 'Tirunelveli', languages: ['ta', 'ml'], specializations: ['prashna', 'vedic'], rates: { chat: 2200, audio: 3200, video: 0 }, isOnline: true, featured: false, rating: 4.7, reviewCount: 176, consultationCount: 1100, headline: 'Prashna (horary) astrology for urgent questions' },
  { displayName: 'Kavitha Raghavan', slug: 'kavitha-raghavan', gender: 'female', experienceYears: 4, city: 'Salem', languages: ['ta', 'en'], specializations: ['tarot', 'relationships'], rates: { chat: 1200, audio: 1800, video: 0 }, isOnline: false, featured: false, rating: 0, reviewCount: 0, consultationCount: 0, headline: 'Tarot readings for relationships', status: 'pending', kycStatus: 'submitted' },
];
for (const a of ASTROLOGERS) {
  const exists = await AstrologerModel.exists({ tenantId, slug: a.slug });
  if (exists) continue;
  await AstrologerModel.create({
    tenantId, code: await nextCode(tenantId, 'astrologers', 'AST'), currency: 'INR', countryCode: 'IN',
    availability: { chat: true, audio: true, video: a.rates.video > 0 }, status: 'approved', kycStatus: 'verified', commissionPercent: 30,
    bio: `${a.displayName} has ${a.experienceYears} years of experience in ${a.specializations.join(', ')}. Consultations are offered in ${a.languages.length} languages.`,
    ...a,
  } as Record<string, unknown>);
}

// ── Services ──
for (const s of [
  { code: 'CHAT_15', name: 'Quick chat consultation', category: 'consultation', priceMinor: 29900, durationMinutes: 15, description: 'Ask one focused question by chat.' },
  { code: 'KUNDLI_REPORT', name: 'Detailed Kundli report', category: 'kundli', priceMinor: 99900, description: 'Birth chart, divisional charts and dasha periods as a PDF.' },
  { code: 'MATCHING', name: 'Marriage matching (Porutham)', category: 'matching', priceMinor: 59900, description: 'Compatibility analysis for two birth profiles.' },
  { code: 'YEARLY', name: 'Yearly prediction report', category: 'report', priceMinor: 79900, description: 'Month-by-month outlook for the year ahead.' },
]) await up(AstrologyServiceModel, { tenantId, code: s.code }, { ...s, tenantId, currency: 'INR', status: 'active' });

// ── Horoscopes (SAMPLE TEXT for demo only) ──
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
const themes = ['steady progress', 'new opportunities', 'patience and planning', 'clear communication', 'renewed energy', 'careful decisions'];
for (const [i, sign] of ZODIAC_SIGNS.entries()) {
  const t = themes[i % themes.length];
  await up(HoroscopeModel, { tenantId, signCode: sign.code, period: 'daily', date: today, language: 'en' }, {
    tenantId, signCode: sign.code, period: 'daily', date: today, language: 'en', status: 'published',
    content: {
      overall: `Sample reading: a day of ${t} for ${sign.name}. Focus on what you can control and keep your plans simple.`,
      career: 'Sample: good time to finish pending work before starting something new.',
      finance: 'Sample: review expenses and avoid impulsive purchases today.',
      relationships: 'Sample: a calm conversation clears a small misunderstanding.',
      wellbeing: 'Sample: short walks and regular meals keep your energy balanced.',
    },
    ratings: { overall: 3 + (i % 3), career: 2 + ((i + 1) % 4), finance: 2 + ((i + 2) % 4), relationships: 3 + ((i + 1) % 3) },
    luckyColor: ['Yellow', 'Green', 'White', 'Red', 'Blue', 'Orange'][i % 6], luckyNumber: (i % 9) + 1,
  });
}

// ── Content ──
for (const b of [
  { title: 'Talk to trusted astrologers', subtitle: 'Verified experts in Vedic, KP, numerology and tarot — chat or call in Tamil and English.', ctaLabel: 'Find an astrologer', ctaUrl: '/astrologers', placement: 'home_hero', order: 1 },
  { title: 'Get 20% bonus on your first recharge', subtitle: 'Use code WELCOME20 on recharges of ₹200 or more.', ctaLabel: 'Recharge wallet', ctaUrl: '/account/wallet', placement: 'home_strip', order: 1 },
]) await up(BannerModel, { tenantId, title: b.title }, { ...b, tenantId, language: 'en', status: 'published' });
for (const [i, f] of [
  ['How are consultations charged?', 'Consultations are charged per minute from your wallet at the rate shown on the astrologer’s profile. The full amount is reserved when you book.'],
  ['Can I cancel a booking?', 'Yes. You can cancel any consultation that has not started and the full amount returns to your wallet instantly.'],
  ['Are astrologers verified?', 'Every astrologer completes identity verification (KYC) and a profile review before appearing on the platform.'],
  ['Is my birth information private?', 'Your birth details are only shared with the astrologer you consult and are never used for advertising.'],
].entries()) await up(FaqModel, { tenantId, question: f[0] }, { tenantId, question: f[0], answer: f[1], category: 'general', language: 'en', order: i + 1, status: 'published' });
for (const p of [
  { slug: 'terms', title: 'Terms and Conditions', body: 'Draft terms — to be reviewed by legal counsel before launch.' },
  { slug: 'privacy', title: 'Privacy Policy', body: 'Draft privacy policy — to be reviewed for DPDP/GDPR compliance before launch.' },
  { slug: 'refund-policy', title: 'Refund and Cancellation Policy', body: 'Consultations cancelled before they start are refunded in full to your wallet.' },
]) await up(ContentPageModel, { tenantId, slug: p.slug, language: 'en' }, { ...p, tenantId, language: 'en', status: 'published' });
for (const t of [
  { code: 'BOOKING_CONFIRMED', name: 'Booking confirmed', channel: 'email', subject: 'Your consultation {{code}} is confirmed', body: 'Hi {{name}}, your {{type}} consultation with {{astrologer}} is confirmed for {{time}}.' },
  { code: 'BOOKING_CONFIRMED', name: 'Booking confirmed', channel: 'push', body: 'Consultation with {{astrologer}} confirmed for {{time}}.' },
  { code: 'WALLET_RECHARGED', name: 'Wallet recharged', channel: 'sms', body: '{{amount}} added to your Astro Drive Talks wallet. Balance: {{balance}}.' },
  { code: 'REFUND_COMPLETED', name: 'Refund completed', channel: 'email', subject: 'Refund {{code}} completed', body: 'Hi {{name}}, {{amount}} has been refunded to your {{destination}}.' },
]) await up(NotificationTemplateModel, { tenantId, code: t.code, channel: t.channel, language: 'en' }, { ...t, tenantId, language: 'en', status: 'active' });

// ── Growth & finance settings ──
await up(PromoCodeModel, { tenantId, code: 'WELCOME20' }, { tenantId, code: 'WELCOME20', description: '20% bonus on first recharge', discountType: 'percent', value: 20, maxDiscountMinor: 20000, minOrderMinor: 20000, appliesTo: ['wallet_recharge'], perCustomerLimit: 1, totalLimit: 5000, status: 'active' });
await up(PromoCodeModel, { tenantId, code: 'DEEPAVALI100' }, { tenantId, code: 'DEEPAVALI100', description: '₹100 bonus on recharges above ₹500', discountType: 'fixed', value: 10000, minOrderMinor: 50000, appliesTo: ['wallet_recharge'], perCustomerLimit: 1, status: 'draft' });
await up(CampaignModel, { tenantId, name: 'Welcome series' }, { tenantId, name: 'Welcome series', objective: 'welcome', channels: ['email', 'push'], audience: 'New customers (first 7 days)', promoCode: 'WELCOME20', budgetMinor: 5000000, status: 'active' });
await up(CancellationPolicyModel, { tenantId, name: 'Standard consultation policy' }, { tenantId, name: 'Standard consultation policy', description: 'Free cancellation until the session starts; astrologer no-show is refunded in full.', appliesTo: ['chat', 'audio', 'video', 'scheduled'], freeCancellationMinutes: 0, feeType: 'none', feeValue: 0, astrologerNoShowRemedy: 'full_refund', refundDestination: 'wallet', status: 'active' });
for (const [i, t] of [['Bronze', 0, ['Basic points earning']], ['Silver', 1000, ['1.25× points', 'Birthday bonus']], ['Gold', 5000, ['1.5× points', 'Priority support']], ['Platinum', 15000, ['2× points', 'Exclusive offers']]].entries())
  await up(LoyaltyTierModel, { tenantId, name: t[0] }, { tenantId, name: t[0], order: i + 1, minPoints: t[1], earnRatePerHundredMinor: 1 + i * 0.25, benefits: t[2], status: 'active' });
await up(PaymentProviderModel, { tenantId, name: 'Razorpay India' }, { tenantId, name: 'Razorpay India', provider: 'razorpay', environment: 'sandbox', countries: ['IN'], currencies: ['INR'], methods: ['upi', 'card', 'netbanking', 'wallet'], priority: 1, supportsRefunds: true, supportsRecurring: true, health: 'unknown', status: 'draft' });
await up(PaymentProviderModel, { tenantId, name: 'Stripe International' }, { tenantId, name: 'Stripe International', provider: 'stripe', environment: 'sandbox', countries: ['SG', 'GB', 'US', 'AE'], currencies: ['SGD', 'GBP', 'USD', 'AED'], methods: ['card'], priority: 2, supportsRefunds: true, health: 'unknown', status: 'draft' });
await up(TaxRuleModel, { tenantId, name: 'India GST — online astrology services' }, { tenantId, name: 'India GST — online astrology services', countryCode: 'IN', taxType: 'GST', ratePercent: 18, inclusive: true, serviceCategory: 'consultation', effectiveFrom: '2026-04-01', status: 'pending_review' });

// ── Demo customer, sample consultations, transactions, refunds, tickets ──
const customerRole = await RoleModel.findOne({ tenantId, code: 'CUSTOMER' }, { _id: 1 }).lean();
const pw = process.env.DEMO_CUSTOMER_PASSWORD;
let customer = await UserModel.findOne({ tenantId, email: 'customer@astrodrivetalks.com' });
if (!customer && pw) {
  customer = await UserModel.create({ tenantId, userCode: await nextCode(tenantId, 'user', 'USR'), name: 'Demo Customer', email: 'customer@astrodrivetalks.com',
    passwordHash: await argon2.hash(pw, { type: argon2.argon2id }), userType: 'customer', roleIds: customerRole ? [customerRole._id] : [], isEmailVerified: true });
}
const sampleNames = ['Arun Prakash', 'Divya Shankar', 'Karthik Rajan', 'Nandhini Mohan', 'Suresh Babu', 'Revathi Krishnan', 'Vignesh Kumar', 'Anitha Selvam'];
const customers = customer ? [customer] : [];
for (const [i, name] of sampleNames.entries()) {
  const email = `sample.customer${i + 1}@example.com`;
  let u = await UserModel.findOne({ tenantId, email });
  if (!u) u = await UserModel.create({ tenantId, userCode: await nextCode(tenantId, 'user', 'USR'), name, email, userType: 'customer', roleIds: customerRole ? [customerRole._id] : [], authProvider: 'email', createdAt: new Date(Date.now() - i * 2 * 86_400_000) });
  customers.push(u);
}

if (!(await ConsultationModel.exists({ tenantId }))) {
  const astrologers = await AstrologerModel.find({ tenantId, status: 'approved' }).lean();
  const statuses = ['completed', 'completed', 'completed', 'confirmed', 'completed', 'cancelled', 'completed', 'in_progress', 'missed', 'completed'] as const;
  const types = ['chat', 'audio', 'chat', 'video', 'chat'] as const;
  for (let i = 0; i < 36; i++) {
    const a = astrologers[i % astrologers.length];
    const c = customers[i % customers.length];
    const type = a.rates?.video ? types[i % types.length] : 'chat';
    const minutes = [10, 15, 20, 30][i % 4];
    const rate = a.rates?.[type] ?? 2000;
    const createdAt = new Date(Date.now() - (i % 14) * 86_400_000 - i * 3_600_000);
    const status = statuses[i % statuses.length];
    const amountMinor = rate * minutes;
    await withTransaction(async (session) => {
      await credit({ tenantId, userId: c._id, amountMinor, category: 'recharge', session, description: 'Demo recharge', idempotencyKey: `demo-recharge-${i}` });
      const [txnR] = await TransactionModel.create([{ tenantId, code: await nextCode(tenantId, 'transactions', 'TXN'), userId: c._id, type: 'wallet_recharge', grossMinor: amountMinor, netMinor: amountMinor, provider: 'demo', method: 'upi', status: 'successful', createdAt }], { session });
      const [con] = await ConsultationModel.create([{ tenantId, code: await nextCode(tenantId, 'consultations', 'CON'), customerId: c._id, astrologerId: a._id, type, mode: i % 3 === 0 ? 'scheduled' : 'instant', durationMinutes: minutes, ratePerMinuteMinor: rate, amountMinor, status, paymentStatus: status === 'cancelled' ? 'refunded' : 'paid', createdAt, scheduledAt: i % 3 === 0 ? createdAt : undefined }], { session });
      await TransactionModel.create([{ tenantId, code: await nextCode(tenantId, 'transactions', 'TXN'), userId: c._id, astrologerId: a._id, consultationId: con._id, type: 'consultation_payment', grossMinor: amountMinor, netMinor: amountMinor, provider: 'wallet', method: 'wallet', status: status === 'cancelled' ? 'refunded' : 'successful', createdAt }], { session });
      void txnR;
      if (status === 'completed' && i % 2 === 0) await ReviewModel.create([{ tenantId, consultationId: con._id, astrologerId: a._id, customerId: c._id, customerName: c.name.split(' ')[0], rating: 4 + (i % 2), comment: ['Very clear and patient explanation.', 'Accurate guidance about my career.', 'Helpful remedies, felt reassured.', 'Explained my dasha period in simple words.'][i % 4] }], { session });
    });
  }
  const first = await TransactionModel.findOne({ tenantId, type: 'consultation_payment' }).lean();
  if (first) {
    await RefundModel.create({ tenantId, code: await nextCode(tenantId, 'refunds', 'RFD'), transactionId: first._id, consultationId: first.consultationId, userId: first.userId, amountMinor: first.netMinor, reason: 'technical_failure', status: 'requested', notes: 'Customer reports the chat disconnected after 2 minutes.' });
    await RefundModel.create({ tenantId, code: await nextCode(tenantId, 'refunds', 'RFD'), userId: first.userId, amountMinor: 15000, reason: 'astrologer_no_show', status: 'under_review' });
  }
  for (const [i, t] of [['Payment deducted but wallet not updated', 'payment', 'high'], ['Unable to join video call', 'technical', 'urgent'], ['Request to delete my account', 'privacy', 'normal']].entries()) {
    const c = customers[i + 1];
    await SupportTicketModel.create({ tenantId, code: await nextCode(tenantId, 'tickets', 'TKT'), userId: c._id, customerName: c.name, subject: t[0], category: t[1], priority: t[2], status: 'open', messages: [{ authorId: c._id, authorType: 'customer', body: t[0] + '. Please help.' }] } as Record<string, unknown>);
  }
}
if (customer) {
  await withTransaction((session) => credit({ tenantId, userId: customer!._id, amountMinor: 50000, category: 'bonus', balanceType: 'bonus', session, description: 'Demo welcome bonus', idempotencyKey: 'demo-welcome-bonus' }));
}

logger.info({ customerCreated: !!customer }, 'Demo data seeded');
await disconnectDatabase();
