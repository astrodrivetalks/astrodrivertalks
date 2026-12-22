import 'server-only';
import type { Field } from '@/lib/admin/resources';
import { authedApi } from '@/lib/api/authed';
import type { Paged } from '@/lib/api/client';

/** Loads select options for ref/refs fields (first 100 records). */
export async function loadRefOptions(fields: Field[]) {
  const out: Record<string, { value: string; label: string }[]> = {};
  await Promise.all(
    fields.filter((f) => (f.type === 'ref' || f.type === 'refs') && f.refApi).map(async (f) => {
      const data = await authedApi<Paged<Record<string, unknown>>>(`/admin/${f.refApi}?limit=100${f.refQuery ? `&${f.refQuery}` : ''}`).catch(() => null);
      out[f.name] = (data?.items ?? []).map((i) => ({ value: String(i._id), label: String(i[f.refLabel ?? 'name'] ?? i._id) }));
    }),
  );
  return out;
}
