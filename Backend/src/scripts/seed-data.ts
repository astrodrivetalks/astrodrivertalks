// Reference data for Vedic (sidereal) astrology. Verify translations with domain experts before production.
export const ZODIAC_SIGNS = [
  { code: 'MESHA', name: 'Mesha', westernName: 'Aries', ta: 'மேஷம்', element: 'fire', lordCode: 'MARS' },
  { code: 'VRISHABHA', name: 'Vrishabha', westernName: 'Taurus', ta: 'ரிஷபம்', element: 'earth', lordCode: 'VENUS' },
  { code: 'MITHUNA', name: 'Mithuna', westernName: 'Gemini', ta: 'மிதுனம்', element: 'air', lordCode: 'MERCURY' },
  { code: 'KARKA', name: 'Karka', westernName: 'Cancer', ta: 'கடகம்', element: 'water', lordCode: 'MOON' },
  { code: 'SIMHA', name: 'Simha', westernName: 'Leo', ta: 'சிம்மம்', element: 'fire', lordCode: 'SUN' },
  { code: 'KANYA', name: 'Kanya', westernName: 'Virgo', ta: 'கன்னி', element: 'earth', lordCode: 'MERCURY' },
  { code: 'TULA', name: 'Tula', westernName: 'Libra', ta: 'துலாம்', element: 'air', lordCode: 'VENUS' },
  { code: 'VRISCHIKA', name: 'Vrischika', westernName: 'Scorpio', ta: 'விருச்சிகம்', element: 'water', lordCode: 'MARS' },
  { code: 'DHANUS', name: 'Dhanus', westernName: 'Sagittarius', ta: 'தனுசு', element: 'fire', lordCode: 'JUPITER' },
  { code: 'MAKARA', name: 'Makara', westernName: 'Capricorn', ta: 'மகரம்', element: 'earth', lordCode: 'SATURN' },
  { code: 'KUMBHA', name: 'Kumbha', westernName: 'Aquarius', ta: 'கும்பம்', element: 'air', lordCode: 'SATURN' },
  { code: 'MEENA', name: 'Meena', westernName: 'Pisces', ta: 'மீனம்', element: 'water', lordCode: 'JUPITER' },
] as const;

export const PLANETS = [
  { code: 'SUN', name: 'Sun', abbreviation: 'Su', ta: 'சூரியன்' },
  { code: 'MOON', name: 'Moon', abbreviation: 'Mo', ta: 'சந்திரன்' },
  { code: 'MARS', name: 'Mars', abbreviation: 'Ma', ta: 'செவ்வாய்' },
  { code: 'MERCURY', name: 'Mercury', abbreviation: 'Me', ta: 'புதன்' },
  { code: 'JUPITER', name: 'Jupiter', abbreviation: 'Ju', ta: 'குரு' },
  { code: 'VENUS', name: 'Venus', abbreviation: 'Ve', ta: 'சுக்கிரன்' },
  { code: 'SATURN', name: 'Saturn', abbreviation: 'Sa', ta: 'சனி' },
  { code: 'RAHU', name: 'Rahu', abbreviation: 'Ra', ta: 'ராகு', isShadow: true },
  { code: 'KETU', name: 'Ketu', abbreviation: 'Ke', ta: 'கேது', isShadow: true },
] as const;

// Vimshottari lord sequence repeats every 9 nakshatras.
const LORDS = ['KETU', 'VENUS', 'SUN', 'MOON', 'MARS', 'RAHU', 'JUPITER', 'SATURN', 'MERCURY'];
const NAKSHATRA_NAMES: [string, string, string][] = [
  ['ASHWINI', 'Ashwini', 'அசுவினி'], ['BHARANI', 'Bharani', 'பரணி'], ['KRITTIKA', 'Krittika', 'கார்த்திகை'],
  ['ROHINI', 'Rohini', 'ரோகிணி'], ['MRIGASHIRA', 'Mrigashira', 'மிருகசீரிடம்'], ['ARDRA', 'Ardra', 'திருவாதிரை'],
  ['PUNARVASU', 'Punarvasu', 'புனர்பூசம்'], ['PUSHYA', 'Pushya', 'பூசம்'], ['ASHLESHA', 'Ashlesha', 'ஆயில்யம்'],
  ['MAGHA', 'Magha', 'மகம்'], ['PURVA_PHALGUNI', 'Purva Phalguni', 'பூரம்'], ['UTTARA_PHALGUNI', 'Uttara Phalguni', 'உத்திரம்'],
  ['HASTA', 'Hasta', 'அஸ்தம்'], ['CHITRA', 'Chitra', 'சித்திரை'], ['SWATI', 'Swati', 'சுவாதி'],
  ['VISHAKHA', 'Vishakha', 'விசாகம்'], ['ANURADHA', 'Anuradha', 'அனுஷம்'], ['JYESHTHA', 'Jyeshtha', 'கேட்டை'],
  ['MOOLA', 'Moola', 'மூலம்'], ['PURVA_ASHADHA', 'Purva Ashadha', 'பூராடம்'], ['UTTARA_ASHADHA', 'Uttara Ashadha', 'உத்திராடம்'],
  ['SHRAVANA', 'Shravana', 'திருவோணம்'], ['DHANISHTA', 'Dhanishta', 'அவிட்டம்'], ['SHATABHISHA', 'Shatabhisha', 'சதயம்'],
  ['PURVA_BHADRAPADA', 'Purva Bhadrapada', 'பூரட்டாதி'], ['UTTARA_BHADRAPADA', 'Uttara Bhadrapada', 'உத்திரட்டாதி'],
  ['REVATI', 'Revati', 'ரேவதி'],
];
const SPAN = 360 / 27;

export const NAKSHATRAS = NAKSHATRA_NAMES.map(([code, name, ta], i) => {
  const startDegree = +(i * SPAN).toFixed(6);
  const endDegree = +((i + 1) * SPAN).toFixed(6);
  const firstSign = Math.floor(startDegree / 30);
  const lastSign = Math.floor((endDegree - 1e-9) / 30);
  const rasiCodes = ZODIAC_SIGNS.slice(firstSign, lastSign + 1).map((s) => s.code);
  return { code, number: i + 1, name, ta, lordCode: LORDS[i % 9], rasiCodes, startDegree, endDegree };
});

export const HOUSES = [
  { number: 1, name: 'Lagna (Self)', significations: ['self', 'body', 'personality'] },
  { number: 2, name: 'Dhana (Wealth)', significations: ['wealth', 'family', 'speech'] },
  { number: 3, name: 'Sahaja (Siblings)', significations: ['siblings', 'courage', 'communication'] },
  { number: 4, name: 'Sukha (Home)', significations: ['mother', 'home', 'vehicles'] },
  { number: 5, name: 'Putra (Children)', significations: ['children', 'intellect', 'merit'] },
  { number: 6, name: 'Ari (Obstacles)', significations: ['enemies', 'health', 'debts'] },
  { number: 7, name: 'Kalatra (Partnership)', significations: ['spouse', 'partnership', 'business'] },
  { number: 8, name: 'Ayu (Longevity)', significations: ['longevity', 'transformation', 'hidden matters'] },
  { number: 9, name: 'Bhagya (Fortune)', significations: ['father', 'fortune', 'dharma'] },
  { number: 10, name: 'Karma (Career)', significations: ['career', 'status', 'action'] },
  { number: 11, name: 'Labha (Gains)', significations: ['gains', 'friends', 'aspirations'] },
  { number: 12, name: 'Vyaya (Loss)', significations: ['expenses', 'foreign lands', 'liberation'] },
];

import { PERMISSION_MODULES } from '../modules/admin/resources.js';

const ACTIONS = ['VIEW', 'CREATE', 'EDIT', 'DELETE'] as const;
export const PERMISSIONS = PERMISSION_MODULES.flatMap((module) =>
  ACTIONS.map((action) => ({ code: `${module}.${action}`, module, action })),
);

const all = (...modules: string[]) => modules.flatMap((m) => ACTIONS.map((a) => `${m}.${a}`));
const view = (...modules: string[]) => modules.map((m) => `${m}.VIEW`);

export const TENANT_ROLES = [
  // Tenant admins manage everything in their tenant except platform-level (TENANT) configuration.
  { code: 'TENANT_ADMIN', name: 'Tenant Administrator', permissionCodes: PERMISSIONS.filter((p) => p.module !== 'TENANT').map((p) => p.code).concat(view('TENANT')) },
  { code: 'OPERATIONS', name: 'Operations', permissionCodes: [...all('ASTROLOGER', 'CONSULTATION', 'SUPPORT', 'CATALOG'), ...view('USER', 'PAYMENT', 'REFUND')] },
  { code: 'FINANCE', name: 'Finance', permissionCodes: [...all('PAYMENT', 'REFUND', 'PAYOUT', 'TAX'), ...view('CONSULTATION', 'USER', 'AUDIT')] },
  { code: 'CONTENT_EDITOR', name: 'Content Editor', permissionCodes: [...all('CONTENT', 'PROMOTION'), ...view('ASTROLOGER')] },
  { code: 'SUPPORT_AGENT', name: 'Support Agent', permissionCodes: [...all('SUPPORT'), ...view('USER', 'CONSULTATION', 'PAYMENT', 'REFUND')] },
  { code: 'AUDITOR', name: 'Auditor (read-only)', permissionCodes: PERMISSIONS.filter((p) => p.action === 'VIEW').map((p) => p.code) },
  { code: 'ASTROLOGER', name: 'Astrologer', permissionCodes: [...view('CONSULTATION', 'CONTENT')] },
  { code: 'CUSTOMER', name: 'Customer', permissionCodes: [...all('BIRTH_PROFILE'), 'KUNDLI.VIEW', 'KUNDLI.CREATE'] },
];
