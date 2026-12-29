import { Avatar, Badge, StatusBadge, Stars } from '@/components/ui';
import { formatDate, formatDateTime, formatMoney, humanize } from '@/lib/format';
import { autoRoleCode, type Column } from '@/lib/admin/resources';

export const getPath = (obj: unknown, path: string): unknown =>
  path.split('.').reduce<unknown>((o, k) => (o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined), obj);

export function Cell({ row, col }: { row: Record<string, unknown>; col: Column }) {
  const v = getPath(row, col.key);
  const empty = <span className="text-ink-400">—</span>;
  switch (col.type) {
    case 'money': return <span className="tabular font-medium">{typeof v === 'number' ? formatMoney(v, String(row.currency ?? 'INR')) : '—'}</span>;
    case 'number': return <span className="tabular">{typeof v === 'number' ? v.toLocaleString('en-IN') : '—'}</span>;
    case 'percent': return <span className="tabular">{typeof v === 'number' ? `${v}%` : '—'}</span>;
    case 'status': return <StatusBadge value={v} />;
    case 'account': { // a chosen role is shown instead of the type; roles add nothing to a Super Admin
      const roles = (v === 'super_admin' ? undefined : row.roles) as { code: string; name: string }[] | undefined;
      const added = roles?.filter((r) => r.code !== autoRoleCode(String(v))) ?? [];
      return (
        <span className="inline-flex max-w-full flex-wrap items-center gap-1">
          {(!added.length || added.length < roles!.length) && <StatusBadge value={v} />}
          {added.map((r) => <Badge key={r.code} tone="neutral">{r.name}</Badge>)}
        </span>
      );
    }
    case 'boolean': return v === undefined ? empty : <Badge tone={v ? 'success' : 'neutral'}>{v ? 'Yes' : 'No'}</Badge>;
    case 'date': return <span className="whitespace-nowrap text-ink-800">{formatDate(v as string)}</span>;
    case 'datetime': return <span className="whitespace-nowrap text-ink-800">{formatDateTime(v as string)}</span>;
    case 'rating': return <Stars value={v as number} />;
    case 'mono': return v ? <span className="font-mono text-xs text-ink-800">{String(v)}</span> : empty;
    case 'strong': return v ? <span className="font-semibold text-ink-900">{String(v)}</span> : empty;
    case 'person':
      return (
        <span className="flex items-center gap-3">
          <Avatar name={String(v ?? '')} photo={getPath(row, col.photoKey ?? 'photoUrl') as string | undefined} size={34} online={row.isOnline as boolean | undefined} />
          <span className="font-semibold text-ink-900">{String(v ?? '—')}</span>
        </span>
      );
    case 'ref': {
      const ref = v as Record<string, unknown> | undefined;
      if (!ref || typeof ref !== 'object') return empty;
      const name = String(ref[col.refLabel ?? 'name'] ?? '—');
      return <span className="inline-flex items-center gap-2.5"><Avatar name={name} photo={ref.photoUrl as string | undefined} size={30} /><span>{name}</span></span>; // every ref column is a person
    }
    case 'tags': {
      const arr = Array.isArray(v) ? v : [];
      if (!arr.length) return empty;
      return (
        <span className="flex flex-wrap gap-1">
          {arr.slice(0, 3).map((t) => <Badge key={String(t)} tone="neutral">{humanize(String(t))}</Badge>)}
          {arr.length > 3 && <span className="text-xs text-ink-600">+{arr.length - 3}</span>}
        </span>
      );
    }
    default: return v === undefined || v === null || v === '' ? empty : <span className="text-ink-800">{String(v)}</span>;
  }
}
