import { env } from '../../config/environment.js';
import { TenantModel } from '../tenants/tenant.model.js';
import { nextCode } from '../users/counter.model.js';
import { AstrologerModel } from './catalog.models.js';

const SLUG = 'astrobot';
// Until they are changed in Admin → Astrologers: ₹9 for 10 minutes, after 10 free messages for each new customer
const DEFAULT_RATE = 90; // paise per minute

/**
 * Adds AstroBot, the AI astrologer, to the default tenant if it is missing. Runs on startup; safe to repeat, and it never
 * changes what an admin has set. It starts as pending: customers see it only after an admin has checked the rate and approved it.
 */
export async function syncAstrobot() {
  const tenant = await TenantModel.findOne({ slug: env.DEFAULT_TENANT_SLUG }, { _id: 1 }).lean();
  if (!tenant) return;
  // A profile from before the free chat had its own checkbox: AstroBot always offered it. Once saved, the admin's choice stays.
  await AstrologerModel.updateOne({ tenantId: tenant._id, slug: SLUG, isAi: true, freeChat: { $exists: false } }, { $set: { freeChat: true } });
  if (await AstrologerModel.exists({ tenantId: tenant._id, slug: SLUG })) return;
  try {
    await AstrologerModel.create({
      tenantId: tenant._id, code: await nextCode(tenant._id, 'astrologers', 'AST'), isAi: true,
      displayName: 'AstroBot', slug: SLUG, headline: 'AI astrologer. Chat any time in Tamil, English or Hindi.',
      bio: 'AstroBot is an AI, not a person. It gives general astrology guidance based on what you share, at any time of day.\n\nIt does not calculate an exact horoscope. For a detailed chart reading, please choose one of our human astrologers.',
      languages: ['ta', 'en', 'hi'], specializations: ['vedic', 'career', 'relationships'],
      rates: { chat: DEFAULT_RATE, audio: 0, video: 0 }, availability: { chat: true, audio: false, video: false },
      freeChat: true,
      commissionPercent: 100, // nobody is paid out for it
      status: 'pending', isOnline: true, // it has no account that signs in, so it is always online
    });
  } catch (err) {
    if ((err as { code?: unknown }).code !== 11000) throw err; // another instance added it at the same moment
  }
}
