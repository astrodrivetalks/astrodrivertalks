'use client';

import { useEffect, useState } from 'react';
import type { Field } from '@/lib/admin/resources';
import { apiFetch } from '@/lib/api/browser';

type Option = { value: string; label: string; code?: string; app?: string };
export type RefOptions = Record<string, Option[]>;

/** Loads select options for ref/refs fields. /admin/lookups needs access to the form's module only, not to the one listed. */
export function useRefOptions(fields: Field[] | undefined): RefOptions | undefined {
  const refs = (fields ?? []).filter((f) => (f.type === 'ref' || f.type === 'refs') && f.lookup);
  const key = refs.map((f) => `${f.name}:${f.lookup}`).join('|');
  const [state, setState] = useState<{ key: string; options: RefOptions } | null>(null);

  useEffect(() => {
    let alive = true;
    const out: RefOptions = {};
    Promise.all(refs.map(async (f) => {
      out[f.name] = await apiFetch<Option[]>(`/admin/lookups/${f.lookup}`).catch(() => []);
    })).then(() => { if (alive) setState({ key, options: out }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` captures the ref fields
  }, [key]);

  if (!refs.length) return {};
  return state?.key === key ? state.options : undefined;
}
