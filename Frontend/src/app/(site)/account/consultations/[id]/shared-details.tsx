import type { ReactNode } from 'react';
import { Baby, CalendarDays, Clock, Crown, Flower2, Globe, Handshake, Heart, MapPin, Orbit, Smile, Star, Sun, UserRound, UsersRound, type LucideIcon } from 'lucide-react';
import { relationshipLabel } from '@/lib/account/relationships';
import type { SessionDetails } from '@/lib/account/types';
import { formatDate, humanize } from '@/lib/format';
import { JathagamButton } from './jathagam-dialog';

type Person = SessionDetails['birthProfiles'][number];
/** line: border and avatar. soft: badge. tint: card background. ink: badge icon. */
interface Theme { line: string; soft: string; tint: string; ink: string; badge: LucideIcon; art: LucideIcon }
const AMBER = { line: '#e08a1e', soft: '#fde3bf', tint: '#fff4e2', ink: '#b45f06' };
const ROSE = { line: '#dc5f7e', soft: '#fdd3da', tint: '#fff0f1', ink: '#c02b4d' };
const VIOLET = { line: '#8246c4', soft: '#e4d5fa', tint: '#f5effe', ink: '#6d33ad' };
const TEAL = { line: '#2b8f86', soft: '#cdebe6', tint: '#eefaf8', ink: '#1d6d66' };
const BLUE = { line: '#3f7fcf', soft: '#d3e4fa', tint: '#eff6fe', ink: '#2b61a6' };
const THEMES: Record<string, Theme> = {
  self: { ...AMBER, badge: UserRound, art: Sun }, spouse: { ...ROSE, badge: Heart, art: Flower2 }, partner: { ...VIOLET, badge: Handshake, art: Orbit },
  child: { ...BLUE, badge: Baby, art: Star }, father: { ...TEAL, badge: UserRound, art: Sun }, mother: { ...ROSE, badge: Heart, art: Flower2 },
  sibling: { ...BLUE, badge: UsersRound, art: Star }, grandfather: { ...TEAL, badge: UserRound, art: Sun }, grandmother: { ...VIOLET, badge: Heart, art: Flower2 },
  friend: { ...TEAL, badge: Smile, art: Orbit }, other: { ...VIOLET, badge: UserRound, art: Star },
};
const MALE = ['father', 'grandfather'];
const FEMALE = ['mother', 'grandmother'];

/** A drawn portrait. It shows a man or a woman only where that is known, and is neutral otherwise. */
function Portrait({ p, theme }: { p: Person; theme: Theme }) {
  const { gender } = p.birthDetails;
  const look = MALE.includes(p.relationship) || gender === 'male' ? 'male' : FEMALE.includes(p.relationship) || gender === 'female' ? 'female' : 'neutral';
  const hair = p.relationship.startsWith('grand') ? '#a8a29a' : '#26211f';
  const skin = '#eba873';
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="h-full w-full rounded-full border-[3px] border-white shadow-[0_6px_16px_-8px_rgba(23,22,19,0.5)]" style={{ background: `linear-gradient(${theme.tint}, ${theme.line}99)` }}>
      {look === 'female' && <path d="M50 14c-20 0-26 15-25 32 1 15-6 22-5 34h60c1-12-6-19-5-34 1-17-5-32-25-32Z" fill={hair} />}
      <path d="M12 104c0-22 15-31 38-31s38 9 38 31Z" fill={look === 'female' ? '#b23a24' : p.relationship === 'self' ? '#fff3dc' : theme.ink} />
      {look === 'female' && <path d="M34 76 74 104H58L28 79Z" fill="#eda32c" />}
      <path d="M41 60h18v13c0 6-18 6-18 0Z" fill="#d9925c" />
      <ellipse cx="50" cy="47" rx="17" ry="20" fill={skin} />
      {look === 'male' && <path d="M33 47c0 16 6 23 17 23s17-7 17-23c-3 7-6 9-10 9-3-2-11-2-14 0-4 0-7-2-10-9Z" fill={hair} />}
      {look === 'female'
        ? <><path d="M50 22c-14 0-20 10-19 26 6-4 15-10 19-20 4 10 13 16 19 20 1-16-5-26-19-26Z" fill={hair} /><circle cx="50" cy="39" r="1.8" fill="#a51d1d" /></>
        : <path d="M32 46c-4-18 4-28 19-28 14 0 21 9 17 28-2-6-3-10-6-13-9 3-18 2-24-1-3 4-4 8-6 14Z" fill={hair} />}
    </svg>
  );
}

function Row({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <dt className="mt-0.5 shrink-0" style={{ color: AMBER.ink }}><Icon size={16} aria-hidden /><span className="sr-only">{label}</span></dt>
      <dd className="min-w-0 text-ink-900 [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function PersonCard({ p }: { p: Person }) {
  const theme = THEMES[p.relationship] ?? THEMES.other;
  const { badge: Badge, art: Art } = theme;
  const { birthDetails: b, birthPlace: at } = p;
  const self = p.relationship === 'self';
  const label = self ? 'Customer' : relationshipLabel(p.relationship);
  return (
    <li className="relative overflow-hidden rounded-3xl border bg-surface p-4 shadow-[0_10px_24px_-18px_rgba(23,22,19,0.5)]" style={{ borderColor: theme.line, background: `linear-gradient(120deg, ${theme.tint}, #fff 55%, ${theme.tint})` }}>
      <Art size={96} strokeWidth={0.8} aria-hidden className="pointer-events-none absolute -right-5 -bottom-5 opacity-20" style={{ color: theme.line }} />
      <div className="relative flex flex-col gap-3.5 @md:flex-row @md:items-center @md:gap-5">
        <div className="flex min-w-0 items-center gap-3.5 @md:flex-1">
          <span className="relative h-[72px] w-[72px] shrink-0 @md:h-24 @md:w-24">
            <Portrait p={p} theme={theme} />
            {self && <span className="absolute -right-1 -bottom-0.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-white" style={{ background: AMBER.ink }}><Crown size={13} aria-hidden /></span>}
          </span>
          <div className="min-w-0">
            <p className="font-display text-lg leading-tight font-bold text-ink-900 [overflow-wrap:anywhere]">{p.profileName}</p>
            <p className="text-sm text-ink-800">({self ? 'the customer' : label})</p>
            <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold text-ink-900" style={{ background: theme.soft }}><Badge size={13} aria-hidden style={{ color: theme.ink }} /> {label}</span>
          </div>
        </div>
        <dl className="space-y-1.5 border-t pt-3.5 text-sm @md:flex-1 @md:border-t-0 @md:border-l @md:pt-0 @md:pl-5" style={{ borderColor: `${theme.line}66` }}>
          <Row icon={CalendarDays} label="Date of birth">{formatDate(b.dateOfBirth)}</Row>
          <Row icon={Clock} label="Birth time">{b.localTime ? <>{b.localTime.slice(0, 5)} <span className="text-ink-800">(Time {humanize(b.timeAccuracy)})</span></> : 'Time not known'}</Row>
          {b.timeZone && <Row icon={Globe} label="Time zone">{b.timeZone}</Row>}
          <Row icon={MapPin} label="Birth place">{[at.city, at.state, at.countryCode].filter(Boolean).join(', ')}</Row>
        </dl>
      </div>
      <JathagamButton p={p} color={theme.ink} />
    </li>
  );
}

const SIGNS = ['♈', '♉', '♊', '♋', '♌', '♍', '♎', '♏', '♐', '♑', '♒', '♓'];
function ZodiacWheel() {
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden className="pointer-events-none absolute -top-16 -right-16 h-44 w-44 opacity-45" style={{ color: AMBER.line }} fill="none" stroke="currentColor" strokeWidth="1">
      {[97, 68, 34, 14].map((r) => <circle key={r} r={r} />)}
      {SIGNS.map((s, i) => (
        <g key={s} transform={`rotate(${i * 30})`}>
          <path d="M0-34V-68M-4-14 0-29 4-14" />
          <text y="-77" transform="rotate(15)" textAnchor="middle" fontSize="15" fill="currentColor" stroke="none">{`${s}\uFE0E`}</text>
        </g>
      ))}
    </svg>
  );
}

/** The question, and the people whose birth details the customer chose to share. The API sends the birth details to the astrologer only. */
export function SharedDetails({ d }: { d: SessionDetails }) {
  return (
    <div className="@container relative overflow-hidden rounded-[var(--radius-card)] border border-line p-3.5" style={{ background: 'linear-gradient(160deg, #fff7ea, #fdf1ec 60%, #fdeedd)' }}>
      <ZodiacWheel />
      <div className="relative space-y-3">
        {d.notes && (
          <div className="flex items-start gap-2.5 rounded-3xl bg-surface/95 p-3 shadow-[0_8px_20px_-16px_rgba(23,22,19,0.5)]">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full rounded-bl-md font-bold text-white" style={{ background: AMBER.ink }} aria-hidden>?</span>
            <p className="min-w-0 self-center text-sm whitespace-pre-line text-ink-900 [overflow-wrap:anywhere]"><span className="font-bold">Question:</span> {d.notes}</p>
          </div>
        )}
        {d.birthProfiles.length > 0 && <ul className="space-y-3" aria-label="Customer details">{d.birthProfiles.map((p) => <PersonCard key={p._id} p={p} />)}</ul>}
      </div>
    </div>
  );
}
