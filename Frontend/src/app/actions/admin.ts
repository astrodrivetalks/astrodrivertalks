'use server';

import { redirect } from 'next/navigation';
import { ApiError } from '@/lib/api/client';
import { authedApi } from '@/lib/api/authed';
import { getResource, type Field } from '@/lib/admin/resources';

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

export async function saveResource(slug: string, id: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  const r = getResource(slug);
  if (!r?.fields) return { error: 'Unknown module' };
  const body: Record<string, unknown> = { ...(id ? {} : r.fixedQuery) };
  for (const f of r.fields) {
    if (id && f.createOnly) continue;
    const v = parseField(f, fd);
    if (v !== undefined && !(typeof v === 'number' && Number.isNaN(v))) setPath(body, f.name, v);
  }
  try {
    await authedApi(`/admin/${r.api}${id ? `/${id}` : ''}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message, fieldErrors: err.details };
    throw err;
  }
  redirect(`/admin/${slug}?saved=1`);
}

export async function deleteResource(slug: string, id: string) {
  const r = getResource(slug);
  if (!r) return;
  await authedApi(`/admin/${r.api}/${id}`, { method: 'DELETE' });
  redirect(`/admin/${slug}?deleted=1`);
}

export async function replyToTicket(id: string, _prev: FormState, fd: FormData): Promise<FormState> {
  const body = String(fd.get('body') ?? '').trim();
  if (!body) return { error: 'Write a reply first.' };
  try {
    await authedApi(`/admin/tickets/${id}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
  } catch (err) {
    if (err instanceof ApiError) return { error: err.message };
    throw err;
  }
  redirect(`/admin/tickets/${id}?replied=1`);
}
