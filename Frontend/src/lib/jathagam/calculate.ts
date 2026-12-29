import { Body, e_tilt, GeoVector, MakeTime, RotateVector, Rotation_EQJ_ECT, SiderealTime, SphereFromVector } from 'astronomy-engine';

/**
 * A birth chart (jathagam): sidereal positions with the Lahiri (Chitrapaksha) ayanamsa, whole-sign houses, the mean node
 * for Rahu, and Vimshottari dasa with years of 365.25 days. All angles are in degrees; signs count from 0 (Mesham),
 * nakshatras from 0 (Aswini).
 */
export interface Birth { date: string; time: string; timeZone: string; latitude: number; longitude: number }
export const GRAHAS = ['SUN', 'MOON', 'MARS', 'MERCURY', 'JUPITER', 'VENUS', 'SATURN', 'RAHU', 'KETU'] as const;
export type Graha = (typeof GRAHAS)[number];
export interface Position { longitude: number; sign: number; degree: number; nakshatra: number; pada: number; navamsa: number }
export interface GrahaPosition extends Position { graha: Graha; retrograde: boolean }
export interface Period { lord: Graha; start: number; end: number }
export interface Jathagam {
  born: number;
  ayanamsa: number; lagna: Position; grahas: GrahaPosition[];
  tithi: number; // 0–29: 0–14 waxing (14 is full moon), 15–29 waning (29 is new moon)
  yoga: number; // 0–26
  dasas: Period[];
}

const BODIES = { SUN: Body.Sun, MOON: Body.Moon, MARS: Body.Mars, MERCURY: Body.Mercury, JUPITER: Body.Jupiter, VENUS: Body.Venus, SATURN: Body.Saturn };
/** Order and years of the dasas; the nakshatras have these lords in turn. */
const DASAS: [Graha, number][] = [['KETU', 7], ['VENUS', 20], ['SUN', 6], ['MOON', 10], ['MARS', 7], ['RAHU', 18], ['JUPITER', 16], ['SATURN', 19], ['MERCURY', 17]];
const DAY = 86_400_000;
const YEAR = 365.25 * DAY;
const CYCLE = 120;
const NAKSHATRA = 360 / 27;
const rad = Math.PI / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;

/** The moment of a local date and time. Uses the zone's rules on that date, e.g. summer time or India's in 1942–45. */
export function toUtc(date: string, time: string, timeZone: string): Date {
  const wall = Date.parse(`${date}T${time.slice(0, 5)}:00Z`);
  const format = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  const offset = (at: number) => {
    const p = Object.fromEntries(format.formatToParts(at).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - at;
  };
  const first = wall - offset(wall);
  return new Date(wall - offset(first));
}

function position(longitude: number): Position {
  const l = norm(longitude);
  return { longitude: l, sign: Math.floor(l / 30), degree: l % 30, nakshatra: Math.floor(l / NAKSHATRA), pada: Math.floor((l % NAKSHATRA) / (NAKSHATRA / 4)) + 1, navamsa: Math.floor(l / (30 / 9)) % 12 };
}

/** General precession since J2000, in degrees; T in Julian centuries. */
const precession = (T: number) => (5028.796195 * T + 1.1054348 * T * T) / 3600;
/** Lahiri: 23°15′00.658″, less nutation, on 21 March 1956. */
const AYANAMSA_1956 = 23.245524743;
const T_1956 = (2435553.5 - 2451545) / 36525;

/** Longitudes of one moment, from the mean equinox. */
function sky(date: Date) {
  const time = MakeTime(date);
  const T = time.tt / 36525;
  const tilt = e_tilt(time);
  const nutation = tilt.dpsi / 3600;
  const ayanamsa = AYANAMSA_1956 + precession(T) - precession(T_1956);
  const toEcliptic = Rotation_EQJ_ECT(time);
  const of = (body: Body) => norm(SphereFromVector(RotateVector(toEcliptic, GeoVector(body, time, true))).lon - nutation - ayanamsa);
  const rahu = norm(125.0445479 - 1934.1362891 * T + 0.0020754 * T * T + (T * T * T) / 467441 - ayanamsa);
  return { time, tilt, nutation, ayanamsa, of, rahu };
}

export function calculate(birth: Birth): Jathagam {
  const at = toUtc(birth.date, birth.time, birth.timeZone);
  const { time, tilt, nutation, ayanamsa, of, rahu } = sky(at);
  const later = sky(new Date(at.getTime() + 3_600_000));

  const grahas = GRAHAS.map((graha): GrahaPosition => {
    if (graha === 'RAHU' || graha === 'KETU') return { graha, retrograde: true, ...position(graha === 'RAHU' ? rahu : rahu + 180) };
    const longitude = of(BODIES[graha]);
    return { graha, retrograde: norm(later.of(BODIES[graha]) - longitude) > 180, ...position(longitude) };
  });

  // The point of the ecliptic that is rising in the east.
  const ramc = (SiderealTime(time) * 15 + birth.longitude) * rad;
  const e = tilt.tobl * rad;
  const rising = Math.atan2(Math.cos(ramc), -(Math.sin(ramc) * Math.cos(e) + Math.tan(birth.latitude * rad) * Math.sin(e))) / rad;
  const lagna = position(rising - nutation - ayanamsa);

  const sun = grahas[0].longitude;
  const moon = grahas[1];
  // The dasa of the Moon's nakshatra is running at birth; the part of the nakshatra already passed is the part already over.
  const first = moon.nakshatra % 9;
  let start = at.getTime() - ((moon.longitude % NAKSHATRA) / NAKSHATRA) * DASAS[first][1] * YEAR;
  const dasas = DASAS.map((_, i): Period => {
    const [lord, years] = DASAS[(first + i) % 9];
    const period = { lord, start, end: start + years * YEAR };
    start = period.end;
    return period;
  });
  return { born: at.getTime(), ayanamsa, lagna, grahas, tithi: Math.floor(norm(moon.longitude - sun) / 12), yoga: Math.floor(norm(moon.longitude + sun) / NAKSHATRA), dasas };
}

/** The nine bhuktis of a dasa: the same order from its own lord, each as long as its share of the 120 years. */
export function bhuktis({ lord, start, end }: Period): Period[] {
  const first = DASAS.findIndex(([g]) => g === lord);
  let from = start;
  return DASAS.map((_, i) => {
    const [g, years] = DASAS[(first + i) % 9];
    const period = { lord: g, start: from, end: from + ((end - start) * years) / CYCLE };
    from = period.end;
    return period;
  });
}
