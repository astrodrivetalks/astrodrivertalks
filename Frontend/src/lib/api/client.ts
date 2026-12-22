import 'server-only';
import { DEV_API_LOG, recordApiCall } from './dev-log';
import { ApiError, type ApiFailure, type ApiSuccess } from './errors';

const BASE_URL = process.env.API_BASE_URL ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000';
const TENANT = process.env.NEXT_PUBLIC_TENANT_SLUG ?? 'astrodrivetalks';

export { ApiError, type Paged } from './errors';

/**
 * Server-side client, used only by public server-rendered pages (home, astrologers, horoscope…).
 * Signed-in areas call the API straight from the browser through lib/api/browser.ts.
 */
export async function api<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  const url = `${BASE_URL}${path}`;
  const method = (rest.method ?? 'GET').toUpperCase();
  const started = DEV_API_LOG ? performance.now() : 0;
  const log = (status: number | 'ERR', response?: unknown) =>
    DEV_API_LOG && recordApiCall({ source: 'server', method, url, status, ms: Math.round(performance.now() - started), request: rest.body, response });
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: {
        'content-type': 'application/json',
        'x-tenant': TENANT,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch (err) {
    log('ERR', { error: err instanceof Error ? err.message : String(err) });
    throw new ApiError(503, 'API_UNREACHABLE', 'Could not reach the server. Is the backend running?');
  }
  if (res.status === 204) { log(204); return undefined as T; }
  const body = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;
  log(res.status, body ?? '(non-JSON response)');
  if (!body) {
    // Non-JSON reply: usually the API crashed or a proxy/host error page (e.g. a serverless 500).
    if (res.status >= 500) throw new ApiError(503, 'API_ERROR', 'The server is having trouble right now. Please try again in a moment.');
    throw new ApiError(res.status, 'BAD_RESPONSE', 'Unexpected server response');
  }
  if (!body.success) throw new ApiError(res.status, body.error.code, body.error.message, body.error.details);
  return body.data;
}
