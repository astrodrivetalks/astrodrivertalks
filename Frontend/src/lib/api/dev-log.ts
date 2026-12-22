/**
 * Dev-only log of the backend calls the Next.js server makes, streamed to the browser console by
 * <DevApiLog /> through /dev/api-log. The browser never calls the API itself (tokens live in httpOnly
 * cookies), so without this the calls are invisible in Chrome DevTools. Does nothing in production.
 */

export const DEV_API_LOG = process.env.NODE_ENV === 'development';

export interface ApiCallEntry {
  id: number;
  at: number;
  source: 'server' | 'proxy';
  method: string;
  url: string;
  status: number | 'ERR';
  ms: number;
  request?: unknown;
  response?: unknown;
}

type Listener = (e: ApiCallEntry) => void;
interface Store { seq: number; buffer: ApiCallEntry[]; listeners: Set<Listener> }

// On globalThis so the buffer survives hot reloads and is shared by every route bundle.
const g = globalThis as typeof globalThis & { __adtApiLog?: Store };
const store = (): Store => (g.__adtApiLog ??= { seq: 0, buffer: [], listeners: new Set() });

const SECRET = /pass(word)?|token|secret|otp|^code$|authorization/i;
const MAX_STRING = 2_000;

function redact(value: unknown, depth = 0): unknown {
  if (depth > 6) return '…';
  if (typeof value === 'string') return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}… (${value.length} chars)` : value;
  if (Array.isArray(value)) return value.length > 50 ? [...value.slice(0, 50).map((v) => redact(v, depth + 1)), `… ${value.length - 50} more`] : value.map((v) => redact(v, depth + 1));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SECRET.test(k) && v != null && typeof v !== 'object' ? '•••' : redact(v, depth + 1)]));
  }
  return value;
}

function parseBody(body: unknown): unknown {
  if (typeof body !== 'string') return undefined;
  try { return JSON.parse(body); } catch { return body; }
}

export function recordApiCall(e: Omit<ApiCallEntry, 'id' | 'at' | 'request' | 'response'> & { request?: unknown; response?: unknown }) {
  if (!DEV_API_LOG) return;
  const s = store();
  const entry: ApiCallEntry = { ...e, id: ++s.seq, at: Date.now(), request: redact(parseBody(e.request)), response: redact(e.response) };
  s.buffer.push(entry);
  if (s.buffer.length > 200) s.buffer.splice(0, s.buffer.length - 200);
  for (const l of s.listeners) l(entry);
}

/** Entries after `afterId`, or from the last few seconds when the browser has seen none yet. */
export function recentApiCalls(afterId?: number): ApiCallEntry[] {
  const { buffer } = store();
  if (afterId != null && Number.isFinite(afterId)) return buffer.filter((e) => e.id > afterId);
  const since = Date.now() - 15_000;
  return buffer.filter((e) => e.at >= since);
}

export function onApiCall(l: Listener): () => void {
  const s = store();
  s.listeners.add(l);
  return () => s.listeners.delete(l);
}
