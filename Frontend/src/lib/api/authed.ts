import 'server-only';
import { redirect } from 'next/navigation';
import { api, ApiError } from './client';
import { getAccessToken } from '../session';

/** Calls the API with the signed-in user's token; sends them to login when the session is gone. */
export async function authedApi<T>(path: string, init: RequestInit = {}, next = '/'): Promise<T> {
  const token = await getAccessToken();
  if (!token) redirect(`/login?next=${encodeURIComponent(next)}`);
  try {
    return await api<T>(path, { ...init, token, cache: 'no-store' });
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) redirect(`/login?next=${encodeURIComponent(next)}`);
    throw err;
  }
}
