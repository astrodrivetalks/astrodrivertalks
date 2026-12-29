'use client';

import { useEffect, useRef, useState } from 'react';
import { ScrollText, X } from 'lucide-react';
import { cx } from '@/components/ui';
import { CITIES } from '@/lib/account/cities';
import type { SessionDetails } from '@/lib/account/types';
import { formatDate } from '@/lib/format';
import type { GrahaPosition, Jathagam, Period } from '@/lib/jathagam/calculate';
import { GRAHA_NAMES, NAKSHATRA_NAMES, SIGN_NAMES, tithiName, YOGA_NAMES } from '@/lib/jathagam/names';

type Person = SessionDetails['birthProfiles'][number];
interface Place { name: string; timeZone: string; latitude: number; longitude: number }
type Chart = Omit<Jathagam, 'dasas'> & { dasas: (Period & { bhuktis: Period[] })[]; now: number };

/** Where the birth was, if the saved details are enough to calculate with. India has one time zone. */
function placeOf({ birthDetails: b, birthPlace: at }: Person): Place | null {
  const timeZone = b.timeZone ?? (at.countryCode === 'IN' ? 'Asia/Kolkata' : undefined);
  return timeZone && at.latitude != null && at.longitude != null ? { name: at.city, timeZone, latitude: at.latitude, longitude: at.longitude } : null;
}

/** The button on a person's card, and the popup with the horoscope calculated from their birth details. */
export function JathagamButton({ p, color }: { p: Person; color: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" aria-label={`Jathagam of ${p.profileName}`} onClick={() => { setOpen(true); dialog.current?.showModal(); }}
        className="relative mt-3.5 flex h-10 w-full items-center justify-center gap-2 rounded-full text-sm font-semibold text-white hover:brightness-110" style={{ background: color }}>
        <ScrollText size={16} aria-hidden /> Jathagam
      </button>
      <dialog ref={dialog} aria-label={`Jathagam of ${p.profileName}`} onClose={() => setOpen(false)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}
        className="m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-3xl overflow-hidden rounded-3xl bg-surface p-0 text-ink-900 shadow-2xl backdrop:bg-ink-900/60">
        {open && (
          <div className="flex max-h-[calc(100dvh-1.5rem)] flex-col">
            <header className="flex items-start gap-3 border-b border-line px-4 py-3 sm:px-6">
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-lg font-bold [overflow-wrap:anywhere]">{p.profileName} <span className="font-medium text-ink-600">· Jathagam ஜாதகம்</span></h2>
                <p className="text-sm text-ink-600 [overflow-wrap:anywhere]">{[formatDate(p.birthDetails.dateOfBirth), p.birthDetails.localTime?.slice(0, 5), p.birthPlace.city].filter(Boolean).join(' · ')}</p>
              </div>
              <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-fundo"><X size={20} aria-hidden /></button>
            </header>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"><Content p={p} /></div>
          </div>
        )}
      </dialog>
    </>
  );
}

const degrees = (d: number) => `${Math.floor(d)}° ${String(Math.floor((d % 1) * 60)).padStart(2, '0')}′`;
const Now = () => <span className="ml-2 rounded-full bg-primary-500 px-2 py-0.5 text-xs font-semibold text-ink-900">Now</span>;

/** Row and column of each sign in the South Indian chart, where the signs never move. */
const CELLS = [[1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2], [4, 1], [3, 1], [2, 1], [1, 1]];
function SouthChart({ title, tamil, lagna, grahas }: { title: string; tamil: string; lagna: number; grahas: Pick<GrahaPosition, 'graha' | 'sign' | 'retrograde'>[] }) {
  return (
    <figure aria-label={`${title} chart`} className="grid aspect-square w-full grid-cols-4 grid-rows-4 gap-px border border-ink-800 bg-ink-800">
      <figcaption className="col-span-2 col-start-2 row-span-2 row-start-2 flex flex-col items-center justify-center bg-primary-50 font-display font-bold">{title}<span className="text-sm font-medium">{tamil}</span></figcaption>
      {CELLS.map(([row, column], sign) => (
        <div key={sign} className={cx('min-w-0 overflow-hidden p-1', sign === lagna ? 'bg-primary-100' : 'bg-surface')} style={{ gridRow: row, gridColumn: column }}>
          <p className="truncate text-[10px] leading-tight text-ink-600">{SIGN_NAMES[sign][0]}</p>
          <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-xs leading-tight font-semibold">
            {sign === lagna && <span className="text-danger">La</span>}
            {grahas.filter((g) => g.sign === sign).map((g) => <span key={g.graha}>{GRAHA_NAMES[g.graha].short}{g.retrograde && g.graha !== 'RAHU' && g.graha !== 'KETU' && <span className="font-normal">(R)</span>}</span>)}
          </p>
        </div>
      ))}
    </figure>
  );
}

function Content({ p }: { p: Person }) {
  const [place, setPlace] = useState(() => placeOf(p));
  if (!p.birthDetails.localTime) return <p className="py-6 text-sm">The birth time is not known. A jathagam needs it, because the lagnam changes about every two hours. Ask the customer for the time.</p>;
  if (!place) {
    return (
      <label className="block py-4 text-sm">
        We don’t have the map position of “{p.birthPlace.city}”. Choose the nearest city to see the jathagam.
        <select defaultValue="" className="mt-3 block h-11 w-full rounded-2xl border border-line bg-surface px-3 text-sm sm:max-w-xs"
          onChange={(e) => { const c = CITIES.find((x) => x.city === e.target.value); if (c) setPlace({ name: c.city, timeZone: c.tz, latitude: c.lat, longitude: c.lng }); }}>
          <option value="" disabled>Nearest city…</option>
          {CITIES.map((c) => <option key={c.city} value={c.city}>{[c.city, c.state].filter(Boolean).join(', ')}</option>)}
        </select>
      </label>
    );
  }
  return <Result date={p.birthDetails.dateOfBirth} time={p.birthDetails.localTime} place={place} approximate={p.birthDetails.timeAccuracy !== 'known'} nearest={place.name !== p.birthPlace.city} />;
}

function Result({ date, time, place, approximate, nearest }: { date: string; time: string; place: Place; approximate: boolean; nearest: boolean }) {
  const [chart, setChart] = useState<Chart | 'error'>();
  const { timeZone, latitude, longitude } = place;
  useEffect(() => {
    let live = true;
    // Loaded only when a popup is opened: the planet calculations are a large download.
    import('@/lib/jathagam/calculate').then(({ calculate, bhuktis }) => {
      const j = calculate({ date, time, timeZone, latitude, longitude });
      if (live) setChart({ ...j, dasas: j.dasas.map((d) => ({ ...d, bhuktis: bhuktis(d) })), now: Date.now() });
    }).catch(() => { if (live) setChart('error'); });
    return () => { live = false; };
  }, [date, time, timeZone, latitude, longitude]);

  if (!chart) return <p role="status" className="py-10 text-center text-sm text-ink-600">Calculating…</p>;
  if (chart === 'error') return <p role="alert" className="py-6 text-sm">The jathagam could not be calculated. Check the connection, close this and try again.</p>;

  const { lagna, grahas, dasas, now } = chart;
  const moon = grahas[1];
  const isNow = (x: Period) => x.start <= now && now < x.end;
  const facts = [
    ['Lagnam', 'லக்னம்', SIGN_NAMES[lagna.sign].join(' ')], ['Rasi', 'ராசி', SIGN_NAMES[moon.sign].join(' ')],
    ['Natchathiram', 'நட்சத்திரம்', `${NAKSHATRA_NAMES[moon.nakshatra].join(' ')}, padam ${moon.pada}`],
    ['Tithi', 'திதி', tithiName(chart.tithi)], ['Yogam', 'யோகம்', YOGA_NAMES[chart.yoga]],
  ];
  const running = dasas.find(isNow);
  const bhukti = running?.bhuktis.find(isNow);
  if (running && bhukti) facts.push(['Dasa now', 'தசை', `${GRAHA_NAMES[running.lord].name} dasa, ${GRAHA_NAMES[bhukti.lord].name} bhukti`]);
  const rows = [{ key: 'LAGNA', name: 'Lagnam', tamil: 'லக்னம்', retrograde: false, at: lagna }, ...grahas.map((g) => ({ key: g.graha as string, name: GRAHA_NAMES[g.graha].name, tamil: GRAHA_NAMES[g.graha].tamil, retrograde: g.retrograde, at: g }))];

  return (
    <div className="space-y-6">
      {(approximate || nearest) && (
        <p className="rounded-2xl bg-warning-soft px-3 py-2 text-sm">{[approximate && 'The birth time is not exact, so the lagnam may differ.', nearest && `Calculated for ${place.name}, the city you chose.`].filter(Boolean).join(' ')}</p>
      )}
      <dl className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:grid-cols-3">
        {facts.map(([label, tamil, value]) => (
          <div key={label} className="rounded-2xl bg-fundo px-3 py-2"><dt className="text-xs text-ink-600">{label} {tamil}</dt><dd className="text-sm font-semibold">{value}</dd></div>
        ))}
      </dl>
      <div className="grid gap-5 sm:grid-cols-2">
        <SouthChart title="Rasi" tamil="ராசி" lagna={lagna.sign} grahas={grahas} />
        <SouthChart title="Navamsam" tamil="நவாம்சம்" lagna={lagna.navamsa} grahas={grahas.map((g) => ({ ...g, sign: g.navamsa }))} />
      </div>
      <section>
        <h3 className="font-display font-bold">Planets கிரகங்கள்</h3>
        <div className="mt-2 overflow-x-auto">
          <table className="tabular w-full text-left text-sm">
            <thead className="text-xs text-ink-600"><tr>{['Planet', 'Rasi', 'Degree', 'Natchathiram, padam'].map((h) => <th key={h} scope="col" className="py-1.5 pr-2 sm:pr-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {rows.map(({ key, name, tamil, retrograde, at }) => (
                <tr key={key} className="border-t border-line align-top">
                  <th scope="row" className="py-1.5 pr-2 sm:pr-3 font-semibold">{name}{retrograde && ' (R)'} <span className="block text-xs font-normal text-ink-600">{tamil}</span></th>
                  <td className="py-1.5 pr-2 sm:pr-3">{SIGN_NAMES[at.sign][0]}</td><td className="py-1.5 pr-2 sm:pr-3">{degrees(at.degree)}</td><td className="py-1.5 pr-2 sm:pr-3">{NAKSHATRA_NAMES[at.nakshatra][0]}, {at.pada}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section>
        <h3 className="font-display font-bold">Dasa and bhukti தசா புத்தி</h3>
        <div className="mt-2 divide-y divide-line rounded-2xl border border-line">
          {dasas.map((d, i) => (
            <details key={d.lord} open={isNow(d)} className="text-sm">
              <summary className={cx('cursor-pointer px-3 py-2.5', isNow(d) && 'font-semibold')}>
                {GRAHA_NAMES[d.lord].name} {GRAHA_NAMES[d.lord].tamil} <span className="tabular font-normal text-ink-600">{i ? formatDate(new Date(d.start)) : 'Birth'} – {formatDate(new Date(d.end))}</span>{isNow(d) && <Now />}
              </summary>
              <ul className="space-y-1 px-3 pb-3 pl-7">
                {/* The first dasa began before birth. */}
                {d.bhuktis.filter((b) => b.end > chart.born).map((b) => (
                  <li key={b.lord} className={cx(isNow(b) && 'font-semibold')}>{GRAHA_NAMES[b.lord].name} <span className="tabular font-normal text-ink-600">until {formatDate(new Date(b.end))}</span>{isNow(b) && <Now />}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>
      <p className="text-xs text-ink-600">(R) means retrograde (vakram). Calculated with the Lahiri ayanamsa ({degrees(chart.ayanamsa)}), the mean position of Rahu and Ketu, and a dasa year of 365.25 days. Software with other settings can differ a little.</p>
    </div>
  );
}
