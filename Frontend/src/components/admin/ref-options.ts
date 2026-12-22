'use client';

import { useEffect, useState } from 'react';
import type { Field } from '@/lib/admin/resources';
import { apiFetch } from '@/lib/api/browser';
import type { Paged } from '@/lib/api/errors';

export type RefOptions = Record<string, { value: string; label: string }[]>;

/** Loads select options for ref/refs fields (first 100 records) from the API in the browser. */
export function useRefOptions(fields: Field[] | undefined): RefOptions | undefined {
  const refs = (fields ?? []).filter((f) => (f.type === 'ref' || f.type === 'refs') && f.refApi);
  const key = refs.map((f) => `${f.name}:${f.refApi}?${f.refQuery ?? ''}`).join('|');
  const [state, setState] = useState<{ key: string; options: RefOptions } | null>(null);

  useEffect(() => {
    let alive = true;
    const out: RefOptions = {};
    Promise.all(refs.map(async (f) => {
      const data = await apiFetch<Paged<Record<string, unknown>>>(`/admin/${f.refApi}?limit=100${f.refQuery ? `&${f.refQuery}` : ''}`).catch(() => null);
      out[f.name] = (data?.items ?? []).map((i) => ({ value: String(i._id), label: String(i[f.refLabel ?? 'name'] ?? i._id) }));
    })).then(() => { if (alive) setState({ key, options: out }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures the ref fields
  }, [key]);

  if (!refs.length) return {};
  return state?.key === key ? state.options : undefined;
}
