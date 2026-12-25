import { env } from '../../config/environment.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../errors/AppError.js';

/**
 * Supabase Storage over its REST API, one private bucket (SUPABASE_BUCKET). Uses the secret key, which bypasses
 * Supabase's row policies, so it must stay on the server: who may upload or open a file is decided by our own routes.
 */
const encode = (path: string) => path.split('/').map(encodeURIComponent).join('/');

function config() {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key } = env;
  if (!url || !key || key.startsWith('sb_publishable_')) {
    logger.error('File uploads need SUPABASE_URL and SUPABASE_SECRET_KEY (the secret key, not the publishable one)');
    throw new AppError(503, 'UPLOADS_NOT_CONFIGURED', 'File uploads are not set up yet');
  }
  return { base: `${url}/storage/v1`, key, bucket: encodeURIComponent(env.SUPABASE_BUCKET) };
}

const unavailable = () => new AppError(502, 'STORAGE_ERROR', 'The file storage is not available right now. Please try again.');

async function call(method: string, route: '/object' | '/object/sign', path: string, body?: { file: Buffer; type: string } | { json: object }) {
  const { base, key, bucket } = config();
  let status = 0;
  let json: Record<string, unknown> = {};
  try {
    const res = await fetch(`${base}${route}/${bucket}/${encode(path)}`, {
      method,
      headers: {
        apikey: key, authorization: `Bearer ${key}`,
        ...(body ? { 'content-type': 'file' in body ? body.type : 'application/json' } : {}),
        ...(body && 'file' in body ? { 'cache-control': 'max-age=31536000' } : {}), // a file never changes: a new one gets a new path
      },
      body: !body ? undefined : 'file' in body ? new Uint8Array(body.file) : JSON.stringify(body.json),
      signal: AbortSignal.timeout(30_000),
    });
    status = res.status;
    json = ((await res.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  } catch (err) {
    logger.error({ err, method }, 'Supabase Storage unreachable');
    throw unavailable();
  }
  // Some errors come as 400 with the real status in the body.
  return { ok: status >= 200 && status < 300, status: Number(json.statusCode) || status, json };
}

function check(r: Awaited<ReturnType<typeof call>>, action: string) {
  if (r.ok) return r.json;
  logger.error({ action, bucket: env.SUPABASE_BUCKET, status: r.status, message: r.json.message }, 'Supabase Storage refused a request');
  throw unavailable();
}

export const putObject = async (path: string, file: Buffer, type: string) => void check(await call('POST', '/object', path, { file, type }), 'upload');

/** Deletes a file. One that is already gone counts as deleted. */
export async function removeObject(path: string) {
  const r = await call('DELETE', '/object', path);
  if (r.status !== 404) check(r, 'delete');
}

/** A link that opens a file until it expires. */
export async function signedUrl(path: string, expiresIn: number) {
  const { signedURL } = check(await call('POST', '/object/sign', path, { json: { expiresIn } }), 'sign');
  if (typeof signedURL !== 'string') throw unavailable();
  return `${config().base}${signedURL}`;
}
