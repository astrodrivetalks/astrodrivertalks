import { config } from '../config';

type ApiResponse<T> =
  | { success: true; data: T }
  | { success: false; error: { code: string; message: string } };

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  init: RequestInit & { token?: string } = {},
): Promise<T> {
  const { token, headers, ...rest } = init;
  let res: Response;
  try {
    res = await fetch(`${config.apiBaseUrl}${path}`, {
      ...rest,
      headers: {
        'content-type': 'application/json',
        'x-tenant': config.tenantSlug,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(headers as Record<string, string>),
      },
    });
  } catch {
    throw new ApiError(
      0,
      'API_UNREACHABLE',
      `Could not reach ${config.apiBaseUrl}. Is the backend running?`,
    );
  }
  const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!body)
    throw new ApiError(
      res.status,
      'BAD_RESPONSE',
      'Unexpected server response',
    );
  if (!body.success)
    throw new ApiError(res.status, body.error.code, body.error.message);
  return body.data;
}

export interface ZodiacSign {
  code: string;
  name: string;
  westernName?: string;
  element: string;
  translations: Record<string, string>;
}
