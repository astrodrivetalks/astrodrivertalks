import 'server-only';
import { cacheLife } from 'next/cache';
import { unstable_rethrow } from 'next/navigation';
import { connection } from 'next/server';
import { api, ApiError, type Paged } from '@/lib/api/client';
import type { ZodiacSign } from '@/lib/api/types';

export interface PublicAstrologer {
  _id: string; code?: string; displayName: string; slug: string; photoUrl?: string; headline?: string; bio?: string;
  gender: string; experienceYears: number; languages: string[]; specializations: string[]; city?: string;
  rates: { chat: number; audio: number; video: number }; currency: string;
  availability: { chat: boolean; audio: boolean; video: boolean };
  /** AstroBot: an AI, not a person. */
  isAi?: boolean;
  /** AI only: the first session is free for this long, once per customer. */
  freeMinutes?: number;
  isOnline: boolean; featured: boolean; rating: number; reviewCount: number; consultationCount: number;
}
export interface Review { _id: string; customerName?: string; rating: number; comment?: string; createdAt: string }
export interface Horoscope {
  _id: string; signCode: string; period: string; date: string; language: string;
  content: { overall?: string; career?: string; finance?: string; relationships?: string; wellbeing?: string };
  ratings?: { overall?: number; career?: number; finance?: number; relationships?: number };
  luckyNumber?: number; luckyColor?: string;
}
export interface Banner { _id: string; title: string; subtitle?: string; ctaLabel?: string; ctaUrl?: string; placement: string }
export interface Faq { _id: string; question: string; answer: string; category: string }
export interface Service { _id: string; code: string; name: string; description?: string; category: string; priceMinor: number; durationMinutes?: number }
export interface ContentPage { _id: string; slug: string; title: string; body?: string; seoTitle?: string; seoDescription?: string; updatedAt: string }

/** 404 becomes null inside the cache boundary (error classes do not survive 'use cache'). */
async function orNull<T>(p: Promise<T>): Promise<T | null> {
  try { return await p; } catch (e) { if (e instanceof ApiError && e.status === 404) return null; throw e; }
}

// Public data is cached briefly. A failed request throws, so failures are never cached.
export async function getSigns() {
  'use cache';
  cacheLife('days');
  return api<ZodiacSign[]>('/master/zodiac-signs');
}

export type AstrologerQuery = { q?: string; specialization?: string; language?: string; type?: string; online?: string; sort?: string; page?: string };
export async function getAstrologers(query: AstrologerQuery & { featured?: string; limit?: string } = {}) {
  'use cache';
  cacheLife('seconds'); // online / offline has to follow the astrologer's login
  const qs = new URLSearchParams(Object.entries(query).filter(([, v]) => v) as [string, string][]).toString();
  return api<Paged<PublicAstrologer>>(`/public/astrologers${qs ? `?${qs}` : ''}`);
}

export async function getAstrologer(slug: string) {
  'use cache';
  cacheLife('seconds'); // online / offline has to follow the astrologer's login
  return orNull(api<{ astrologer: PublicAstrologer; reviews: Review[] }>(`/public/astrologers/${encodeURIComponent(slug)}`));
}

export async function getHoroscopes(sign?: string, period = 'daily') {
  'use cache';
  cacheLife('hours');
  const qs = new URLSearchParams({ period, ...(sign ? { sign } : {}) });
  return api<{ date: string | null; items: Horoscope[] }>(`/public/horoscopes?${qs}`);
}

export async function getBanners(placement: string) {
  'use cache';
  cacheLife('hours');
  return api<Banner[]>(`/public/banners?placement=${placement}`);
}

export async function getFaqs() {
  'use cache';
  cacheLife('hours');
  return api<Faq[]>('/public/faqs');
}

export async function getServices() {
  'use cache';
  cacheLife('hours');
  return api<Service[]>('/public/services');
}

export async function getContentPage(slug: string) {
  'use cache';
  cacheLife('hours');
  return orNull(api<ContentPage>(`/public/pages/${encodeURIComponent(slug)}`));
}

/**
 * Loads public data for a page section at request time, never during the build, so a deploy
 * neither depends on the API being reachable nor bakes an "unavailable" state into static HTML.
 * The data itself is still served from the server cache ('use cache' above). Call inside <Suspense>.
 */
export async function load<T>(fn: () => Promise<T>): Promise<T> {
  await connection();
  return fn();
}

/** Like load(), but an optional section that fails at request time renders as null. */
export async function safe<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await load(fn);
  } catch (err) {
    unstable_rethrow(err);
    return null;
  }
}

/** Rasi codes, so sign pages can be listed without calling the API at build time. */
export const SIGN_CODES = ['MESHA', 'VRISHABHA', 'MITHUNA', 'KARKA', 'SIMHA', 'KANYA', 'TULA', 'VRISCHIKA', 'DHANUS', 'MAKARA', 'KUMBHA', 'MEENA'];

export const SPECIALIZATIONS = ['vedic', 'kp', 'numerology', 'tarot', 'vastu', 'palmistry', 'prashna', 'marriage', 'career', 'finance', 'health', 'remedies', 'muhurtham', 'relationships', 'family'];
export const SIGN_GLYPH: Record<string, string> = {
  MESHA: '♈', VRISHABHA: '♉', MITHUNA: '♊', KARKA: '♋', SIMHA: '♌', KANYA: '♍', TULA: '♎', VRISCHIKA: '♏', DHANUS: '♐', MAKARA: '♑', KUMBHA: '♒', MEENA: '♓',
};
