'use client';

import { autoRoleCode, isMainRole, ROLE_PARAMS, type Filter, type RoleOption } from '@/lib/admin/resources';
import { useApi } from '@/lib/api/use-api';
import { go } from '@/lib/nav';
import { humanize } from '@/lib/format';

/** Every role in one dropdown. Choosing one shows its accounts at once, keeps the search and other filters, and starts at page 1. */
export function RoleFilter({ f, slug, params }: { f: Filter; slug: string; params: Record<string, string | string[] | undefined> }) {
  const roles = useApi<RoleOption[]>('/admin/lookups/roles').data ?? [];
  const main = f.options.map((type) => ({ value: `userType:${type}`, label: roles.find((r) => r.code === autoRoleCode(type))?.label ?? humanize(type) }));
  const others = roles.filter((r) => r.code && !isMainRole(r.code)).map((r) => ({ value: `role:${r.code}`, label: r.label }));
  const value = params.userType ? `userType:${params.userType}` : params.role ? `role:${params.role}` : '';
  const options = [...main, ...others];

  const choose = (next: string) => {
    const q = new URLSearchParams(Object.entries(params).filter(([k, v]) => typeof v === 'string' && v && ![...ROLE_PARAMS, 'page', 'saved', 'deleted'].includes(k)) as [string, string][]);
    if (next) q.set(...(next.split(':') as [string, string]));
    go(`/admin/${slug}${q.size ? `?${q}` : ''}`);
  };
  return (
    <select value={value} onChange={(e) => choose(e.target.value)} aria-label={f.label}
      className="h-10 min-w-0 flex-1 basis-full rounded-full border border-line bg-surface px-4 text-sm font-semibold text-ink-900 sm:max-w-60 sm:flex-none sm:basis-auto focus:border-ink-900 focus:outline-none">
      <option value="">All roles</option>
      {value && !options.some((o) => o.value === value) && <option value={value}>{humanize(value.split(':')[1]!.toLowerCase())}</option>}
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}
