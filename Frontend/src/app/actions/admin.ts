'use client';

// Admin form handlers. They run in the browser and call the API directly (visible in DevTools → Network).
import { ApiError } from '@/lib/api/errors';
import { apiFetch, invalidate } from '@/lib/api/browser';
import { go } from '@/lib/nav';
import { getResource, isShown, type Field } from '@/lib/admin/resources';

export type FormState = { error?: string; fieldErrors?: Record<string, string[]> };

function setPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split('.');
  let cur = obj;
  keys.slice(0, -1).forEach((k) => {
    cur[k] = (cur[k] as Record<string, unknown>) ?? {};
    cur = cur[k] as Record<string, unknown>;
  });
  cur[keys.at(-1)!] = value;
}

function parseField(f: Field, fd: FormData): unknown {
  if (f.type === 'boolean') return fd.get(f.name) === 'on';
  if (f.type === 'flags') return Object.fromEntries((f.options ?? []).map((o) => [o, fd.get(`${f.name}.${o}`) === 'on']));
  if (f.type === 'refs') return fd.getAll(f.name).map(String);
  const raw = String(fd.get(f.name) ?? '').trim();
  if (raw === '') return undefined;
  switch (f.type) {
    case 'number': return Number(raw);
    case 'money': return Math.round(parseFloat(raw) * 100);
    case 'tags': return raw.split(',').map((t) => t.trim()).filter(Boolean);
    case 'datetime': return new Date(raw).toISOString();
    default: return raw;
  }
}

function toBody(fields: Field[], fd: FormData, isEdit: boolean, body: Record<string, unknown> = {}) {
  for (const f of fields) {
    if ((isEdit && f.createOnly) || !isShown(f, (k) => fd.get(k))) continue;
    const v = isEdit && f.clearable && fd.get(f.name) === '' ? null : parseField(f, fd);
    if (v !== undefined && !(typeof v === 'number' && Number.isNaN(v))) setPath(body, f.name, v);
  }
  return body;
}

async function submit(slug: string, path: string, method: 'POST' | 'PATCH', body: Record<string, unknown>): Promise<FormState> {
  try {
    await apiFetch(path, { method, body: JSON.stringify(body) });
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message, fieldErrors: err.details };
    return { error: err instanceof Error ? err.message : 'Something went wrong.' };
  }
  invalidate();
  // User Management returns to the Astrologer tab after saving an astrologer.
  go(`/admin/${slug}?${slug === 'staff' && body.userType === 'astrologer' ? 'userType=astrologer&' : ''}saved=1`);
  return {};
}

export async function saveResource(slug: string, id: string | null, fields: Field[] | undefined, _prev: FormState, fd: FormData): Promise<FormState> {
  const r = getResource(slug);
  if (!r || !fields) return { error: 'Unknown module' };
  const body = toBody(fields, fd, !!id, id ? {} : { ...r.fixedQuery });
  const withProfile = body.astrologer ? '/astrologer' : ''; // account and astrologer profile, saved together
  return submit(slug, `/admin/${r.api}${id ? `/${id}` : ''}${withProfile}`, id ? 'PATCH' : 'POST', body);
}

/** User Management form of an astrologer without an account. With an email, the API creates and links the account. */
export const saveUnlinkedAstrologer = async (profileId: string, fields: Field[], _prev: FormState, fd: FormData): Promise<FormState> =>
  submit('staff', `/admin/users/astrologer/${profileId}`, 'PATCH', toBody(fields, fd, true));

/** Accounts are hidden and can be restored; everything else is removed. */
export const deleteQuestion = (api: string, name: string) => (api === 'users'
  ? `Delete “${name}”? They can no longer sign in, and an astrologer is taken off the site. To restore the account later, choose the status filter Deleted and set it back to Active.`
  : `Delete “${name}”? This can’t be undone.`);

/** Deletes a record and refreshes the lists on screen, without leaving the page. */
export async function removeRecord(slug: string, id: string) {
  await apiFetch(`/admin/${getResource(slug)!.api}/${id}`, { method: 'DELETE' });
  invalidate();
}

export async function deleteResource(slug: string, id: string) {
  await removeRecord(slug, id);
  go(`/admin/${slug}?deleted=1`);
}

export async function replyToTicket(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const body = String(fd.get('body') ?? '').trim();
  if (!body) return { error: 'Write a reply first.' };
  try {
    await apiFetch(`/admin/tickets/${id}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    return { error: err instanceof Error ? err.message : 'Something went wrong.' };
  }
  invalidate();
  go(`/admin/tickets/${id}?replied=1`);
  return {};
}
