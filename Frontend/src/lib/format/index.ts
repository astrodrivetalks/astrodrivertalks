export const formatMoney = (minor: number | undefined | null, currency = 'INR') =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: (minor ?? 0) % 100 === 0 ? 0 : 2 }).format((minor ?? 0) / 100);

/** How a session's price is made up, e.g. ₹30 × 15 min × 2 people. */
export const priceText = (rateMinor: number, minutes: number, people: number, ai = false) =>
  `${ai ? `${formatMoney(rateMinor * AI_MINUTES)} per ${AI_MINUTES} min, ${minutes} min` : `${formatMoney(rateMinor)} × ${minutes} min`}${people > 1 ? ` × ${people} people` : ''}`;

/** The AI astrologer is priced and sold in blocks of this many minutes. Its rate is still stored per minute. */
export const AI_MINUTES = 10;
/** Free messages for a customer with an astrologer who is OK with free chats. The API decides; this is for texts before sign-in. */
export const FREE_CHATS = 10;

export const formatDate = (v?: string | Date | null) =>
  v ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' }).format(new Date(v)) : '—';

export const formatDateTime = (v?: string | Date | null) =>
  v ? new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).format(new Date(v)) : '—';

export const humanize = (s?: string | null) => (s ? s.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase()) : '—');

export const initials = (name?: string) =>
  (name ?? '?').split(/\s+/).filter((p) => !/^(dr|shri|guru|pandit|acharya)\.?$/i.test(p)).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');

export const LANGUAGE_NAMES: Record<string, string> = { ta: 'Tamil', en: 'English', hi: 'Hindi', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', ar: 'Arabic', ms: 'Malay' };
