import type { Graha } from './calculate';

/** English (as said in Tamil Nadu) and Tamil names, in the order the calculation counts them. */
export const SIGN_NAMES = [
  ['Mesham', 'மேஷம்'], ['Rishabam', 'ரிஷபம்'], ['Mithunam', 'மிதுனம்'], ['Kadagam', 'கடகம்'], ['Simmam', 'சிம்மம்'], ['Kanni', 'கன்னி'],
  ['Thulam', 'துலாம்'], ['Viruchigam', 'விருச்சிகம்'], ['Dhanusu', 'தனுசு'], ['Magaram', 'மகரம்'], ['Kumbam', 'கும்பம்'], ['Meenam', 'மீனம்'],
] as const;
export const GRAHA_NAMES: Record<Graha, { short: string; name: string; tamil: string }> = {
  SUN: { short: 'Su', name: 'Sun', tamil: 'சூரியன்' }, MOON: { short: 'Mo', name: 'Moon', tamil: 'சந்திரன்' }, MARS: { short: 'Ma', name: 'Mars', tamil: 'செவ்வாய்' },
  MERCURY: { short: 'Me', name: 'Mercury', tamil: 'புதன்' }, JUPITER: { short: 'Ju', name: 'Jupiter', tamil: 'குரு' }, VENUS: { short: 'Ve', name: 'Venus', tamil: 'சுக்கிரன்' },
  SATURN: { short: 'Sa', name: 'Saturn', tamil: 'சனி' }, RAHU: { short: 'Ra', name: 'Rahu', tamil: 'ராகு' }, KETU: { short: 'Ke', name: 'Ketu', tamil: 'கேது' },
};
export const NAKSHATRA_NAMES = [
  ['Aswini', 'அசுவினி'], ['Bharani', 'பரணி'], ['Karthigai', 'கார்த்திகை'], ['Rohini', 'ரோகிணி'], ['Mirugaseeridam', 'மிருகசீரிடம்'], ['Thiruvathirai', 'திருவாதிரை'],
  ['Punarpoosam', 'புனர்பூசம்'], ['Poosam', 'பூசம்'], ['Ayilyam', 'ஆயில்யம்'], ['Magam', 'மகம்'], ['Pooram', 'பூரம்'], ['Uthiram', 'உத்திரம்'], ['Hastham', 'அஸ்தம்'],
  ['Chithirai', 'சித்திரை'], ['Swathi', 'சுவாதி'], ['Visakam', 'விசாகம்'], ['Anusham', 'அனுஷம்'], ['Kettai', 'கேட்டை'], ['Moolam', 'மூலம்'], ['Pooradam', 'பூராடம்'],
  ['Uthiradam', 'உத்திராடம்'], ['Thiruvonam', 'திருவோணம்'], ['Avittam', 'அவிட்டம்'], ['Sadayam', 'சதயம்'], ['Poorattathi', 'பூரட்டாதி'], ['Uthirattathi', 'உத்திரட்டாதி'], ['Revathi', 'ரேவதி'],
] as const;
const TITHIS = ['Prathamai', 'Dvithiyai', 'Thrithiyai', 'Chathurthi', 'Panchami', 'Sashti', 'Sapthami', 'Ashtami', 'Navami', 'Dasami', 'Ekadasi', 'Dvadasi', 'Thrayodasi', 'Chathurdasi'];
export const tithiName = (i: number) => (i === 14 ? 'Pournami (full moon)' : i === 29 ? 'Amavasai (new moon)' : `${TITHIS[i % 15]} (${i < 15 ? 'waxing' : 'waning'} moon)`);
export const YOGA_NAMES = [
  'Vishkambham', 'Preethi', 'Ayushman', 'Saubhagyam', 'Sobhanam', 'Athigandam', 'Sukarmam', 'Dhrithi', 'Soolam', 'Gandam', 'Vriddhi', 'Dhruvam', 'Vyagatham', 'Harshanam',
  'Vajram', 'Siddhi', 'Vyathipatham', 'Variyan', 'Parigam', 'Sivam', 'Siddham', 'Sadhyam', 'Subham', 'Suklam', 'Brahmam', 'Indram', 'Vaidhrithi',
];
