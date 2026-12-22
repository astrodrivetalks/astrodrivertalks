import 'server-only';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000';
const TENANT = process.env.NEXT_PUBLIC_TENANT_SLUG ?? 'astrodrivetalks';

type ApiSuccess<T> = { success: true; data: T };
type ApiFailure = { success: false; error: { code: string; message: string; details?: Record<string, string[]> } };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: Record<string, string[]>) {
    super(message);
  }
}

export interface Paged<T> { items: T[]; total: number; page: number; limit: number }

export async function api<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      headers: {
        'content-type': 'application/json',
        'x-tenant': TENANT,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
    });
  } catch {
    throw new ApiError(503, 'API_UNREACHABLE', 'Could not reach the server. Is the backend running?');
  }
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as ApiSuccess<T> | ApiFailure | null;
  if (!body) {
    // Non-JSON reply: usually the API crashed or a proxy/host error page (e.g. a serverless 500).
    if (res.status >= 500) throw new ApiError(503, 'API_ERROR', 'The server is having trouble right now. Please try again in a moment.');
    throw new ApiError(res.status, 'BAD_RESPONSE', 'Unexpected server response');
  }
  if (!body.success) throw new ApiError(res.status, body.error.code, body.error.message, body.error.details);
  return body.data;
}
