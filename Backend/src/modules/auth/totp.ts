import crypto from 'node:crypto';
import { env } from '../../config/environment.js';

/** Time-based one-time codes (RFC 6238: SHA-1, 6 digits, 30 seconds), as used by Google Authenticator. */
const STEP_SECONDS = 30;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Encode(buf: Buffer) {
  let bits = '';
  for (const b of buf) bits += b.toString(2).padStart(8, '0');
  return (bits.match(/.{1,5}/g) ?? []).map((g) => ALPHABET[parseInt(g.padEnd(5, '0'), 2)]).join('');
}
function base32Decode(s: string) {
  const bits = [...s].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((g) => parseInt(g, 2)));
}

export const newSecret = () => base32Encode(crypto.randomBytes(20));

export function totp(secret: string, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac = crypto.createHmac('sha1', base32Decode(secret)).update(counter).digest();
  const offset = mac[19]! & 0xf;
  return ((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}

/** The time step a code belongs to, allowing one step of clock drift either way; undefined = wrong code. */
export function matchStep(secret: string, code: string, now = Date.now()): number | undefined {
  if (!/^\d{6}$/.test(code)) return undefined;
  const current = Math.floor(now / 1000 / STEP_SECONDS);
  return [current, current - 1, current + 1].find((s) => crypto.timingSafeEqual(Buffer.from(totp(secret, s)), Buffer.from(code)));
}

export const otpauthUrl = (secret: string, account: string, issuer: string) =>
  `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;

// ---- Storage: secrets are encrypted (AES-256-GCM), so a database copy alone can't generate codes ----

const key = (use: string) =>
  Buffer.from(crypto.hkdfSync('sha256', env.MFA_ENCRYPTION_KEY ?? env.JWT_ACCESS_SECRET, '', `adt-mfa-${use}`, 32));

export function encryptSecret(plain: string) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key('secret'), iv);
  const data = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), data].map((b) => b.toString('base64url')).join('.');
}
export function decryptSecret(stored: string) {
  const [iv, tag, data] = stored.split('.').map((p) => Buffer.from(p, 'base64url')) as [Buffer, Buffer, Buffer];
  const d = crypto.createDecipheriv('aes-256-gcm', key('secret'), iv, { authTagLength: 16 });
  d.setAuthTag(tag);
  return Buffer.concat([d.update(data), d.final()]).toString('utf8');
}

/** Ten base32 characters (50 random bits), shown once as XXXXX-XXXXX. */
export const newRecoveryCode = () => base32Encode(crypto.randomBytes(7)).slice(0, 10).replace(/^(.{5})/, '$1-');
export const hashRecoveryCode = (code: string) =>
  crypto.createHmac('sha256', key('recovery')).update(code.toUpperCase().replace(/[^A-Z2-7]/g, '')).digest('hex');
