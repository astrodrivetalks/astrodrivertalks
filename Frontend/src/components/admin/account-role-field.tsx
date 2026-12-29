'use client';

import { useFormikContext } from 'formik';
import { autoRoleCode, defaultRefs, typeForRole, type Field, type RoleOption } from '@/lib/admin/resources';
import { cx } from '@/components/ui';
import { humanize } from '@/lib/format';

const ABOUT: Record<string, string> = {
  tenant_staff: 'A staff account. It opens only the admin panel menus that this role allows.',
  tenant_admin: 'Runs this business in the admin panel.',
  super_admin: 'Has full access to everything.',
  astrologer: 'Takes consultations on the website and app.',
  customer: 'Books and pays on the website and app.',
};
const SAVED = 'saved';
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

/**
 * One dropdown to choose one role, which replaces the earlier one. It also sets the account type: a built-in role (Super
 * Admin, Tenant Staff…) is a type itself, and any other role sets the type it is meant for.
 */
export function AccountRoleField({ f, roles, options, isEdit, error }: { f: Field; roles: Field; options: RoleOption[]; isEdit: boolean; error?: string }) {
  const { values, initialValues, setValues } = useFormikContext<Record<string, unknown>>();
  const types = f.options ?? [];
  const main = (type: string) => options.find((o) => o.code === autoRoleCode(type));
  const choices = [
    ...types.map((type) => ({ value: type, label: main(type)?.label ?? humanize(type), type, ids: defaultRefs(roles, options, type) })),
    ...options.flatMap((o) => {
      const type = typeForRole(o);
      return type && types.includes(type) ? [{ value: o.value, label: o.label, type, ids: [o.value] }] : [];
    }),
  ];
  const read = (v: Record<string, unknown>) => ({ type: String(v[f.name] ?? ''), ids: (v[roles.name] as string[] | undefined) ?? [] });
  const match = ({ type, ids }: ReturnType<typeof read>) => choices.find((c) => c.type === type && same(c.ids, ids));

  // An account saved with several roles, or without the usual one, stays as it is until another role is chosen.
  const saved = read(initialValues);
  const other = isEdit && saved.type && !match(saved) ? saved : undefined;
  const otherNames = other && options.filter((o) => other.ids.includes(o.value)).map((o) => o.label).join(', ');
  const now = read(values);
  const value = match(now)?.value ?? (other && now.type ? SAVED : '');
  const id = `f-${f.name}`;

  const choose = (next: string) => {
    const c = next === SAVED ? saved : choices.find((x) => x.value === next);
    setValues({ ...values, [f.name]: c?.type ?? '', [roles.name]: c?.ids ?? [] });
  };

  return (
    <div className="min-w-0">
      <label htmlFor={id} className="text-sm font-medium text-ink-900">{f.label} <span className="text-danger" aria-hidden>*</span></label>
      <select id={id} name={f.name} value={value} onChange={(e) => choose(e.target.value)} aria-invalid={!!error} aria-describedby={`${id}-hint`}
        className="mt-1.5 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink-900 focus:border-ink-900 focus:ring-2 focus:ring-primary-300 focus:outline-none aria-[invalid=true]:border-danger">
        {!value && <option value="">Select…</option>}
        {other && <option value={SAVED}>{humanize(other.type)}{otherNames ? `: ${otherNames}` : ''} (as saved)</option>}
        {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
      </select>
      <p id={`${id}-hint`} className={cx('mt-1.5 text-xs', error ? 'font-medium text-danger' : 'text-ink-600')}>
        {error ?? (!value ? 'Choose one role.' : value === SAVED ? 'These roles were saved earlier. Choosing another role replaces them.' : ABOUT[now.type])}
      </p>
    </div>
  );
}
