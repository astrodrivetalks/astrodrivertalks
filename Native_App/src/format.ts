import type { Mode, PublicAstrologer } from './api/client';

// Same rules and texts as the website (Frontend/src/lib/format/index.ts).

export const formatMoney = (minor: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: minor % 100 === 0 ? 0 : 2,
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);

/** The AI astrologer is priced in blocks of this many minutes. Its rate is still stored per minute. */
export const AI_MINUTES = 10;
/** Free messages with an astrologer who is OK with free chats. The API decides; this is only for texts. */
export const FREE_CHATS = 10;

export const humanize = (s: string) =>
  s.replace(/[_-]+/g, ' ').replace(/^\w/, c => c.toUpperCase());

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(p => !/^(dr|shri|guru|pandit|acharya)\.?$/i.test(p))
    .slice(0, 2)
    .map(p => p[0]?.toUpperCase())
    .join('');

const LANGUAGE_NAMES: Record<string, string> = {
  ta: 'Tamil',
  en: 'English',
  hi: 'Hindi',
  te: 'Telugu',
  ml: 'Malayalam',
  kn: 'Kannada',
  ar: 'Arabic',
  ms: 'Malay',
};
export const languageNames = (codes: string[]) =>
  codes.map(c => LANGUAGE_NAMES[c] ?? c).join(', ');

export const MODE_LABEL: Record<Mode, string> = {
  chat: 'Chat',
  audio: 'Call',
  video: 'Video',
};

/** The kinds of session that can be booked: turned on, with a price. */
export const bookableModes = (a: PublicAstrologer) =>
  (['chat', 'audio', 'video'] as const).filter(
    m => a.availability[m] && a.rates[m] > 0,
  );

export const shownRate = (a: PublicAstrologer, rate: number) =>
  formatMoney(a.isAi ? rate * AI_MINUTES : rate);
export const rateUnit = (a: PublicAstrologer) =>
  a.isAi ? `${AI_MINUTES} min` : 'min';

export const hasFreeChat = (a: PublicAstrologer) =>
  !!a.freeChat && a.availability.chat && a.rates.chat > 0;

export const bookLabel = (online: boolean) =>
  online ? 'Book Consulting Now' : 'Book Consulting';
