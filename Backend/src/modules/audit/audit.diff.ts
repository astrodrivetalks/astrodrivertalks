import { flatten } from '../../shared/utils/flatten.js';

export interface FieldChange { field: string; from?: unknown; to?: unknown }

const HIDDEN = '[hidden]';
const IGNORED = /^(_id|__v|id|tenantId|createdAt|updatedAt|idempotencyKey)$/;
/** Credentials, and private customer content: only the fact that they changed is recorded. */
const SECRET = /(password|passcode|token|secret|hash|credential|apikey|privatekey|firebaseuid|otp)/i;
const PRIVATE = /^(birthDetails|birthPlace|messages|notes)(\.|$)/;
const CONTACT = /(^|\.)(email|mobile|phone)$/i;
const MAX_FIELDS = 60;
const MAX_LENGTH = 500;

/** a•••@gmail.com, •••3210 */
export function maskContact(v: string) {
  const at = v.indexOf('@');
  return at > 0 ? `${v[0]}•••${v.slice(at)}` : `•••${v.slice(-4)}`;
}

function present(field: string, v: unknown) {
  if (v === undefined || v === null || v === '') return undefined;
  if (SECRET.test(field) || PRIVATE.test(field)) return HIDDEN;
  if (CONTACT.test(field)) return maskContact(String(v));
  const text = typeof v === 'string' ? v : JSON.stringify(v);
  return text.length > MAX_LENGTH ? `${text.slice(0, MAX_LENGTH)}…` : v;
}

// JSON first, so ObjectIds and Dates compare and store as plain strings.
const plain = (doc: unknown): Record<string, unknown> => (doc ? flatten(JSON.parse(JSON.stringify(doc))) : {});

/** Field-by-field previous and new values. `touched` adds written fields that are never read back, e.g. a password. */
export function diff(before: unknown, after: unknown, touched: string[] = []): FieldChange[] {
  const a = plain(before);
  const b = plain(after);
  const out: FieldChange[] = [];
  for (const field of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (IGNORED.test(field) || JSON.stringify(a[field] ?? null) === JSON.stringify(b[field] ?? null)) continue;
    const from = present(field, a[field]);
    const to = present(field, b[field]);
    if (from !== undefined || to !== undefined) out.push({ field, from, to });
  }
  for (const field of touched) if (SECRET.test(field) && !out.some((c) => c.field === field)) out.push({ field, to: HIDDEN });
  return out.slice(0, MAX_FIELDS);
}

const LABEL_KEYS = ['name', 'displayName', 'title', 'subject', 'profileName', 'question', 'code', 'key'];
export function labelOf(doc: unknown): string | undefined {
  const d = (doc ?? {}) as Record<string, unknown>;
  const v = LABEL_KEYS.map((k) => d[k]).find((x) => typeof x === 'string' && x);
  return v ? String(v).slice(0, 140) : undefined;
}
