import 'server-only';

const BASE_URL = process.env.API_BASE_URL ?? 'http://localhost:4000/api/v1';
const TENANT = process.env.NEXT_PUBLIC_TENANT_SLUG ?? 'astrodrivetalks';

type ApiSuccess<T> = { success: true; data: T };
type ApiFailure = { success: false; error: { code: string; message: string; details?: unknown } };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<T> {
  const { token, headers, ...rest } = init;
  const res = await fetch(`${BASE_URL}${path}`, {
    ...rest,
    headers: {
      'content-type': 'application/json',
      'x-tenant': TENANT,
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });
  if (res.status === 204) return undefined as T;
  const body = (await res.json()) as ApiSuccess<T> | ApiFailure;
  if (!body.success) throw new ApiError(res.status, body.error.code, body.error.message);
  return body.data;
}
