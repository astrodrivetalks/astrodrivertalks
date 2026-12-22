/** Converts nested partial updates to dot-paths so sibling fields are not overwritten. Arrays are set whole. */
export function flatten(obj: Record<string, unknown>, prefix = ''): Record<string, unknown> {
  return Object.entries(obj).reduce<Record<string, unknown>>((acc, [k, v]) => {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      Object.assign(acc, flatten(v as Record<string, unknown>, path));
    } else if (v !== undefined) acc[path] = v;
    return acc;
  }, {});
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
