/**
 * Audit catalog: which page (module) and category every API route belongs to, and which action it performs.
 * Only create, update and delete are audited, so reads and view-only pages (e.g. Dashboard) are left out.
 * Admin and account pages come from the permission catalog; the pages below have no permissions of their own.
 */
import { MODULES, moduleKey } from '../roles/permission-catalog.js';

export const CRUD = ['create', 'update', 'delete'] as const;
export type Crud = (typeof CRUD)[number];
/** portal = the website and admin panel in a browser; mobile = the Android / iOS app. */
export const SOURCES = ['portal', 'mobile'] as const;
export type Source = (typeof SOURCES)[number];

export interface AuditModule {
  key: string;
  label: string;
  group: string;
  /** Which app the page is in: the admin panel, or the customer website / mobile app. */
  app: 'admin' | 'app';
}

const admin = (group: string, rows: [string, string][]): AuditModule[] => rows.map(([key, label]) => ({ key, label, group, app: 'admin' }));

export const AUDIT_MODULES: AuditModule[] = [
  { key: 'AUTH', label: 'Sign-in & registration', group: 'Sign-in', app: 'app' },
  ...MODULES.filter((m) => m.actions.includes('WRITE') || m.actions.includes('DELETE')).map(({ key, label, group, app }) => ({ key, label, group, app })),
  { key: 'UPLOADS', label: 'Uploaded files', group: 'Files', app: 'app' },
  ...admin('Platform', [
    ['TENANTS', 'Tenants'], ['SUBSCRIPTION_PLANS', 'Subscription plans'], ['FEATURE_FLAGS', 'Feature flags'], ['REGIONS', 'Regions'],
    ['COUNTRIES', 'Countries'], ['CURRENCIES', 'Currencies'], ['LANGUAGES', 'Languages'],
  ]),
];
const BY_KEY = new Map(AUDIT_MODULES.map((m) => [m.key, m]));
export const auditModule = (key: string) => BY_KEY.get(key);

const ME: Record<string, string> = { wallet: 'APP_WALLET', transactions: 'APP_WALLET', consultations: 'APP_CONSULTATIONS', 'astrologer-profiles': 'APP_CONSULTATIONS', astrologer: 'APP_ASTRO_PROFILE', tickets: 'APP_SUPPORT', photo: 'UPLOADS' };
const METHOD: Record<string, Crud> = { POST: 'create', PATCH: 'update', PUT: 'update', DELETE: 'delete' };

/** POST routes whose last segment says what they really do. */
const VERBS: Record<string, { crud: Crud; verb: string }> = {
  messages: { crud: 'update', verb: 'reply' },
  cancel: { crud: 'update', verb: 'cancel' },
  join: { crud: 'update', verb: 'join' },
  end: { crud: 'update', verb: 'end' },
  review: { crud: 'create', verb: 'review' },
  reset: { crud: 'update', verb: 'mfa-reset' },
  recharge: { crud: 'create', verb: 'recharge' },
  more: { crud: 'update', verb: 'add-time' },
  confirm: { crud: 'update', verb: 'recharge-paid' },
};
const AUTH: Record<string, { crud: Crud; verb: string }> = {
  '/auth/register': { crud: 'create', verb: 'register' },
  '/auth/login': { crud: 'create', verb: 'login' },
  '/auth/otp/email/verify': { crud: 'create', verb: 'login-email-code' },
  '/auth/firebase': { crud: 'create', verb: 'login-phone-or-google' },
  '/auth/mfa/verify': { crud: 'create', verb: 'login-authenticator' },
  '/auth/logout': { crud: 'delete', verb: 'logout' },
};

export interface AuditRoute { module: AuditModule; resourceType: string; crud: Crud; verb: string; resourceId?: string }

/** Maps a request (path without the API prefix) to its page and action; undefined = not audited (reads, session checks, helpers). */
export function auditRoute(method: string, path: string): AuditRoute | undefined {
  const crud = METHOD[method];
  if (!crud) return undefined;
  const seg = path.split('/').filter(Boolean);
  const [area, name] = seg;
  if (area === 'auth') {
    const a = method === 'POST' ? AUTH[`/${seg.join('/')}`] : undefined;
    return a && { module: BY_KEY.get('AUTH')!, resourceType: 'auth', ...a };
  }
  if (seg.at(-1) === 'promo-check') return undefined; // a POST that only looks up a discount
  if (area === 'me' && name === 'wallet' && seg.at(-1) === 'sync') return undefined; // runs on every wallet visit
  // Live sessions: sync runs every few seconds, and each chat message is already stored with its sender and time.
  if (area === 'me' && name === 'consultations' && ['sync', 'messages'].includes(seg.at(-1)!)) return undefined;
  let key: string | undefined;
  let resourceType = name ?? '';
  if (area === 'admin' && name) key = moduleKey(name);
  else if (area === 'me' && name) key = ME[name];
  else if (area === 'birth-profiles') { key = 'APP_BIRTH_PROFILES'; resourceType = area; }
  else if (area === 'uploads') { key = 'UPLOADS'; resourceType = area; }
  const module = key ? BY_KEY.get(key) : undefined;
  if (!module) return undefined;
  const special = seg.at(-1) === 'photo' ? { crud: 'update' as const, verb: 'photo' } : method === 'POST' ? VERBS[seg.at(-1)!] : undefined; // removing a photo doesn't delete the account
  return { module, resourceType, crud, verb: crud, ...special, resourceId: seg.find((s) => /^[a-f\d]{24}$/i.test(s)) };
}
