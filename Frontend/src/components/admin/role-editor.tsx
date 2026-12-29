'use client';

import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { BookOpen, Check, ChevronDown, Copy, Eye, Info, Lock, Pencil, RotateCcw, Search, ShieldCheck, Trash2 } from 'lucide-react';
import { apiFetch, invalidate } from '@/lib/api/browser';
import { ApiError } from '@/lib/api/errors';
import { useApi } from '@/lib/api/use-api';
import { go } from '@/lib/nav';
import { ACTIONS, can, togglePermission, withTabs, type Action, type PermissionCatalog, type PermissionModule, type RoleApp } from '@/lib/permissions';
import { useSession } from '@/components/session/session-provider';
import { QueryView, NotFoundCard } from '@/components/session/query-view';
import { Alert, Badge, Button, ButtonLink, Card, Skeleton, cx } from '@/components/ui';
import { FormMessage } from '@/components/ui/form';
import { FormikProvider, setIn, useFormik, type FormikErrors } from 'formik';
import { TextField } from '@/components/ui/formik-fields';
import { roleSchema } from '@/lib/forms/schemas';
import { PageHeader } from './page-header';
import { ICONS } from './icons';

interface Role {
  _id: string; code: string; name: string; description?: string; app?: RoleApp; isSystem?: boolean; permissionCodes: string[]; updatedAt?: string;
}

const APPS: { value: RoleApp; label: string; hint: string }[] = [
  { value: 'admin', label: 'Admin panel', hint: 'Staff roles: which admin menus they see and what they can change' },
  { value: 'app', label: 'Customer app', hint: 'Website and mobile app roles, e.g. Customer and Astrologer' },
];
const COLUMN: Record<Action, { label: string; icon: ReactNode }> = {
  SHOW: { label: 'Show', icon: <Eye size={18} aria-hidden /> },
  READ: { label: 'Read', icon: <BookOpen size={18} aria-hidden /> },
  WRITE: { label: 'Write', icon: <Pencil size={18} aria-hidden /> },
  DELETE: { label: 'Delete', icon: <Trash2 size={18} aria-hidden /> },
};
const crumbs = (last: string) => [{ label: 'Admin', href: '/admin' }, { label: 'Roles & permissions', href: '/admin/roles' }, { label: last }];
const EDITOR_SKELETON = <div className="space-y-6"><Skeleton className="h-40" /><Skeleton className="h-[560px]" /></div>;

// ───────── Pages ─────────

export function RoleEditView({ id }: { id: string }) {
  const q = useApi<Role>(`/admin/roles/${id}`);
  const notFound = <NotFoundCard title="Role not found" />;
  if (q.error?.status === 400) return notFound;
  return <QueryView q={q} skeleton={EDITOR_SKELETON} notFound={notFound}>{(role) => <RoleEditor key={role.updatedAt} role={role} />}</QueryView>;
}

export function RoleNewView() {
  const from = useSearchParams().get('from');
  const q = useApi<Role>(from ? `/admin/roles/${from}` : null);
  if (!from) return <RoleEditor />;
  return (
    <QueryView q={q} skeleton={EDITOR_SKELETON} notFound={<RoleEditor />}>
      {(src) => <RoleEditor copyOf={src} />}
    </QueryView>
  );
}

// ───────── Editor ─────────

function RoleEditor({ role, copyOf }: { role?: Role; copyOf?: Role }) {
  const { user } = useSession();
  const isNew = !role;
  const seed = role ?? copyOf;
  const formik = useFormik({
    initialValues: {
      name: copyOf ? `${copyOf.name} (copy)`.slice(0, 80) : (role?.name ?? ''),
      code: copyOf ? `${copyOf.code}_COPY`.slice(0, 40) : (role?.code ?? ''),
      description: seed?.description ?? '',
    },
    validationSchema: roleSchema(!role),
    onSubmit: () => save(),
  });
  const { name, code, description } = formik.values;
  const [app, setApp] = useState<RoleApp>(seed?.app ?? 'admin');
  const [granted, setGranted] = useState(() => new Set(seed?.permissionCodes ?? []));
  const [state, setState] = useState<{ error?: string; saved?: boolean }>({});
  const catalog = useApi<PermissionCatalog>(`/admin/permission-modules?app=${app}`);

  const isSuper = user?.userType === 'super_admin';
  const fixed = role?.code === 'SUPER_ADMIN'; // always has full access
  const locked = fixed || (!!role?.isSystem && !isSuper);
  const readOnly = locked || !can(user, 'ROLES', 'WRITE');
  const dirty = isNew || name !== role.name || description !== (role.description ?? '') || !sameSet(granted, new Set(role.permissionCodes));

  const changeApp = (next: RoleApp) => { setApp(next); setGranted(new Set()); };

  async function save() {
    setState({});
    const permissionCodes = [...granted].sort();
    const body = isNew ? { code, name, description: description || undefined, app, permissionCodes } : { name, description, permissionCodes };
    try {
      const saved = await apiFetch<Role>(`/admin/roles${isNew ? '' : `/${role._id}`}`, { method: isNew ? 'POST' : 'PATCH', body: JSON.stringify(body) });
      invalidate();
      if (isNew) go(`/admin/roles/${saved._id}`);
      else setState({ saved: true });
    } catch (err) {
      if (err instanceof ApiError && err.details) {
        let errors: FormikErrors<typeof formik.values> = {};
        for (const [k, v] of Object.entries(err.details)) if (k in formik.values) errors = setIn(errors, k, v.join(' '));
        formik.setErrors(errors);
      }
      setState({ error: err instanceof ApiError ? err.message : 'Something went wrong. Try again.' });
    }
  }

  const title = isNew ? (copyOf ? `Duplicate ${copyOf.name}` : 'New role') : role.name;
  return (
    <>
      <PageHeader
        title={title}
        description={isNew ? 'Choose what this role can see and change.' : role.description || 'Role'}
        crumbs={crumbs(isNew ? 'New' : role.name)}
        actions={
          <>
            {role && <RoleTypeBadge role={role} />}
            {role && can(user, 'ROLES', 'WRITE') && (
              <ButtonLink href={`/admin/roles/new?from=${role._id}`} variant="outline" size="sm"><Copy size={16} aria-hidden /> Duplicate</ButtonLink>
            )}
          </>
        }
      />

      <div className="space-y-6">
        {locked && (
          <Alert tone="info">
            <span className="inline-flex items-center gap-2"><Lock size={16} aria-hidden /> <span>{fixed ? 'Super Admins always have full access, so this role can’t be changed.' : <>This is a built-in role. Only a Super Admin can change it. Use <b>Duplicate</b> to make a custom role from it.</>}</span></span>
          </Alert>
        )}

        <Card className="p-4 sm:p-6 md:p-8">
          <FormikProvider value={formik}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <TextField name="name" id="role-name" label="Role name" required disabled={readOnly} maxLength={80} placeholder="Regional manager" />
            <TextField name="code" id="role-code" label="Code" required={isNew} hint={isNew ? 'Letters, numbers, - and _. Fixed once saved.' : 'Fixed once saved.'}
              inputClassName="font-mono uppercase" disabled={!isNew || readOnly} maxLength={40} placeholder="REGIONAL_MANAGER"
              onChange={(e) => formik.setFieldValue('code', e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '_'))} />
            <TextField name="description" id="role-desc" label="Description" className="md:col-span-2" disabled={readOnly} maxLength={300} placeholder="What this role is for" />
            <fieldset className="md:col-span-2">
              <legend className="text-sm font-medium text-ink-900">Applies to</legend>
              <div className="mt-1.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {APPS.map((a) => {
                  const active = app === a.value;
                  return (
                    <label key={a.value} className={cx('flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors', active ? 'border-ink-900 bg-primary-50' : 'border-line hover:bg-fundo', (!isNew || readOnly) && 'cursor-default opacity-80')}>
                      <input type="radio" name="app" value={a.value} checked={active} onChange={() => changeApp(a.value)} disabled={!isNew || readOnly} className="mt-1 accent-ink-900" />
                      <span><span className="block text-sm font-semibold text-ink-900">{a.label}</span><span className="block text-xs text-ink-600">{a.hint}</span></span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          </div>
          </FormikProvider>
        </Card>

        <QueryView q={catalog} skeleton={<Skeleton className="h-[560px]" />}>
          {(cat) => <PermissionMatrix catalog={cat} granted={granted} onChange={(g) => { setGranted(g); setState({}); }} readOnly={readOnly} />}
        </QueryView>

        {!readOnly && (
          <div className="sticky bottom-4 z-10 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 rounded-2xl border border-line bg-surface/95 p-3 sm:p-4 shadow-lg backdrop-blur">
            <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
              {formik.submitCount > 0 && !formik.isValid ? <FormMessage error="Please fix the highlighted fields." /> : state.error ? <FormMessage error={state.error} /> : state.saved && !dirty ? <FormMessage ok="Saved. People with this role get the new access within a few seconds. Someone new to the admin panel has to sign in again." /> : (
                <p className="text-sm text-ink-600">{dirty ? 'You have unsaved changes.' : 'No changes.'}</p>
              )}
            </div>
            <ButtonLink href="/admin/roles" variant="ghost">Cancel</ButtonLink>
            <Button onClick={() => formik.submitForm()} disabled={formik.isSubmitting || !dirty}>
              <Check size={16} aria-hidden /> {formik.isSubmitting ? 'Saving…' : isNew ? 'Create role' : 'Save changes'}
            </Button>
          </div>
        )}

        {role && !role.isSystem && can(user, 'ROLES', 'DELETE') && <DeleteRole role={role} />}
      </div>
    </>
  );
}

function RoleTypeBadge({ role }: { role: Role }) {
  return role.isSystem
    ? <Badge tone="dark"><ShieldCheck size={12} aria-hidden /> Built-in role</Badge>
    : <Badge tone="primary">Custom role</Badge>;
}

function DeleteRole({ role }: { role: Role }) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  async function remove() {
    if (!window.confirm(`Delete the role "${role.name}"? This can't be undone.`)) return;
    setBusy(true);
    try {
      await apiFetch(`/admin/roles/${role._id}`, { method: 'DELETE' });
      invalidate();
      go('/admin/roles?deleted=1');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the role.');
      setBusy(false);
    }
  }
  return (
    <Card className="max-w-xl p-6">
      <h2 className="mb-2 text-sm font-semibold text-ink-900">Delete role</h2>
      <p className="mb-4 text-sm text-ink-600">Removes this custom role. A role that is still assigned to someone can&apos;t be deleted. Recorded in the audit log.</p>
      {error && <div className="mb-3"><FormMessage error={error} /></div>}
      <Button variant="danger" size="sm" onClick={remove} disabled={busy}><Trash2 size={16} aria-hidden /> Delete role</Button>
    </Card>
  );
}

// ───────── Permission matrix ─────────

function PermissionMatrix({ catalog, granted: stored, onChange, readOnly }: { catalog: PermissionCatalog; granted: Set<string>; onChange: (g: Set<string>) => void; readOnly: boolean }) {
  const [query, setQuery] = useState('');
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const all = useMemo(() => catalog.groups.flatMap((g) => g.modules), [catalog]);
  const granted = useMemo(() => withTabs(stored, all), [stored, all]);
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog.groups;
    const matches = (m: PermissionModule) => `${m.label} ${m.key} ${m.description ?? ''}`.toLowerCase().includes(q);
    return catalog.groups
      .map((g) => ({ ...g, modules: g.name.toLowerCase().includes(q) ? g.modules : g.modules.filter((m) => matches(m) || g.modules.some((o) => matches(o) && (o.parent === m.key || m.parent === o.key))) }))
      .filter((g) => g.modules.length);
  }, [catalog, query]);
  const visible = groups.flatMap((g) => g.modules.filter((m) => !m.parent)); // tabs follow their module

  const has = (m: PermissionModule, a: Action) => granted.has(`${m.key}.${a}`);
  const setMany = (mods: PermissionModule[], a: Action, on: boolean) => {
    let next = granted;
    for (const m of mods) if (m.actions.includes(a)) next = togglePermission(next, all, m, a, on);
    onChange(next);
  };
  const enableAll = () => onChange(new Set([...granted, ...all.filter((m) => visible.some((v) => v.key === m.key || v.key === m.parent)).flatMap((m) => m.actions.map((a) => `${m.key}.${a}`))]));
  const clearAll = () => setMany(visible, 'SHOW', false);

  const modules = all.filter((m) => !m.parent);
  const counts = Object.fromEntries(ACTIONS.map((a) => [a, modules.filter((m) => has(m, a)).length])) as Record<Action, number>;
  const total = ACTIONS.reduce((n, a) => n + counts[a], 0);

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-4 p-4 sm:p-6 sm:pb-4">
        <div>
          <h2 className="font-ui text-xl font-bold text-ink-900">Module Permissions</h2>
          <p className="mt-1 text-sm text-ink-600">{catalog.app === 'admin' ? 'Admin panel menus, grouped like the sidebar.' : 'Customer website and app sections.'} Configure access with the toggles.</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          <div className="relative w-full sm:w-60">
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-600" aria-hidden />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search modules…" aria-label="Search modules"
              className="h-10 w-full rounded-full border border-line bg-surface pr-4 pl-10 text-sm focus:border-ink-900 focus:outline-none" />
          </div>
          {!readOnly && (
            <>
              <Button variant="outline" size="sm" onClick={enableAll}><Check size={16} aria-hidden /> Enable all</Button>
              <Button variant="outline" size="sm" onClick={clearAll}><RotateCcw size={16} aria-hidden /> Clear all</Button>
            </>
          )}
        </div>
      </div>

      <div className="mx-4 mb-4 flex items-start sm:mx-6 sm:items-center gap-3 rounded-2xl border border-[#c9daf8] bg-[#eef4fe] px-4 py-3 text-sm text-ink-900">
        <Info size={18} className="shrink-0 text-[#2f6fe0]" aria-hidden />
        <span>Read, Write and Delete require <b>Show</b>. Write and Delete also turn on Read. Turning a menu off hides it from the sidebar. The account types listed under User Management can be shown or hidden one by one; hidden accounts can’t be opened either.</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full table-fixed text-sm">
          <thead>
            <tr className="border-y border-line bg-fundo/70">
              <th scope="col" className="px-3 py-3.5 text-left font-semibold sm:px-6 text-ink-900">Module</th>
              {ACTIONS.map((a) => (
                <th key={a} scope="col" className="w-12 px-0.5 py-3 font-semibold text-ink-900 sm:w-20 sm:px-2 xl:w-36">
                  <span className="inline-flex flex-col items-center gap-1 text-[11px] sm:text-sm xl:flex-row xl:gap-2">{COLUMN[a].icon} {COLUMN[a].label}</span>
                </th>
              ))}
            </tr>
          </thead>
          {groups.length === 0 && (
            <tbody><tr><td colSpan={5} className="px-6 py-10 text-center text-ink-600">No modules match “{query}”.</td></tr></tbody>
          )}
          {groups.map((g) => (
            <tbody key={g.name}>
              {(catalog.groups.length > 1) && (
                <tr className="border-b border-line bg-primary-50/60">
                  <th scope="rowgroup" className="px-3 py-2.5 text-left text-xs font-bold sm:px-6 tracking-wider text-ink-600 uppercase">
                    {g.name} <span className="font-medium normal-case">· {g.modules.filter((m) => !m.parent).length} {g.modules.filter((m) => !m.parent).length === 1 ? 'module' : 'modules'}</span>
                  </th>
                  {ACTIONS.map((a) => {
                    const mods = g.modules.filter((m) => !m.parent && m.actions.includes(a));
                    if (!mods.length) return <td key={a} />;
                    const on = mods.filter((m) => has(m, a)).length;
                    return (
                      <td key={a} className="px-0.5 py-2.5 text-center sm:px-3">
                        <Toggle size="sm" checked={on === mods.length} mixed={on > 0 && on < mods.length} disabled={readOnly}
                          label={`${COLUMN[a].label} for every module in ${g.name}`} onChange={(v) => setMany(mods, a, v)} />
                      </td>
                    );
                  })}
                </tr>
              )}
              {g.modules.filter((m) => !m.parent).map((m) => {
                const tabs = g.modules.filter((t) => t.parent === m.key);
                const tabsOpen = !closed.has(m.key) || !!query.trim();
                const Icon = m.icon ? ICONS[m.icon] : undefined;
                const shown = has(m, 'SHOW');
                return (
                  <Fragment key={m.key}>
                  <tr className="border-b border-line last:border-b-0 hover:bg-fundo/50">
                    <th scope="row" className="px-3 py-3 text-left font-normal sm:px-6">
                      <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-nowrap">
                        <span className="hidden h-9 w-9 shrink-0 sm:flex items-center justify-center rounded-xl bg-fundo text-ink-800">{Icon ? <Icon size={18} aria-hidden /> : <ShieldCheck size={18} aria-hidden />}</span>
                        <span className="min-w-0">
                          <span className="block font-semibold text-ink-900">{m.label}</span>
                          {m.description && <span className="hidden truncate text-xs text-ink-600 sm:block">{m.description}</span>}
                        </span>
                        {tabs.length > 0 && (
                          <button type="button" aria-expanded={tabsOpen} aria-label={`Account types in ${m.label}`} onClick={() => setClosed((c) => { const n = new Set(c); if (!n.delete(m.key)) n.add(m.key); return n; })}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-ink-800 hover:bg-fundo">
                            {tabs.filter((t) => has(t, 'SHOW')).length} of {tabs.length} types <ChevronDown size={14} aria-hidden className={cx('transition-transform', tabsOpen && 'rotate-180')} />
                          </button>
                        )}
                      </span>
                    </th>
                    {ACTIONS.map((a) => (
                      <td key={a} className="px-0.5 py-3 text-center sm:px-3">
                        {m.actions.includes(a) ? (
                          <Toggle checked={has(m, a)} disabled={readOnly} dim={a !== 'SHOW' && !shown}
                            label={`${COLUMN[a].label} ${m.label}`} onChange={(v) => onChange(togglePermission(granted, all, m, a, v))} />
                        ) : <span className="text-ink-400" title={`${m.label} has no ${COLUMN[a].label.toLowerCase()} action`}>—</span>}
                      </td>
                    ))}
                  </tr>
                  {tabsOpen && tabs.map((t, i) => (
                    <tr key={t.key} className="border-b border-line bg-fundo/30 last:border-b-0 hover:bg-fundo/60">
                      <th scope="row" className="py-0 pr-1 pl-4 text-left sm:pr-6 sm:pl-10 font-normal">
                        <span className="flex items-stretch gap-2 sm:gap-3">
                          <span aria-hidden className="relative w-3 shrink-0 sm:w-5">
                            <span className={cx('absolute top-0 left-0 border-l border-ink-400', i === tabs.length - 1 ? 'h-1/2' : 'h-full')} />
                            <span className="absolute top-1/2 left-0 w-full border-t border-ink-400" />
                          </span>
                          <span className="min-w-0 py-2.5">
                            <span className="block font-medium text-ink-900">{t.label}</span>
                            {t.description && <span className="hidden truncate text-xs text-ink-600 sm:block">{t.description}</span>}
                          </span>
                        </span>
                      </th>
                      <td className="px-0.5 py-2.5 text-center sm:px-3">
                        <Toggle size="sm" checked={has(t, 'SHOW')} disabled={readOnly} label={`Show ${t.label} in ${m.label}`} onChange={(v) => onChange(togglePermission(granted, all, t, 'SHOW', v))} />
                      </td>
                      <td colSpan={3} className="px-1 py-2.5 sm:px-3 text-center text-xs text-ink-600">{i === 0 && `Read, Write and Delete follow ${m.label}`}</td>
                    </tr>
                  ))}
                  </Fragment>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-line px-4 py-4 text-sm sm:px-6 text-ink-600">
        <span className={cx('inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold', total ? 'bg-success-soft text-success' : 'bg-fundo text-ink-600')}>
          <Check size={16} aria-hidden /> {total} {total === 1 ? 'permission' : 'permissions'} enabled
        </span>
        <span className="text-line" aria-hidden>|</span>
        <span>{modules.length} modules</span>
        {ACTIONS.map((a) => <span key={a}>• {COLUMN[a].label}: <b className="font-semibold text-ink-800 tabular">{counts[a]}</b></span>)}
      </div>
    </Card>
  );
}

function Toggle({ checked, mixed, onChange, label, disabled, dim, size = 'md' }: {
  checked: boolean; mixed?: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean; dim?: boolean; size?: 'sm' | 'md';
}) {
  const on = checked || mixed;
  const dims = size === 'sm' ? { track: 'h-5 w-9', knob: 'h-4 w-4', x: 'translate-x-4' } : { track: 'h-5 w-9 sm:h-7 sm:w-12', knob: 'h-4 w-4 sm:h-6 sm:w-6', x: 'translate-x-4 sm:translate-x-5' };
  return (
    <button
      type="button" role="switch" aria-checked={mixed ? 'mixed' : checked} aria-label={label} title={label} disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative inline-flex shrink-0 items-center rounded-full p-0.5 before:absolute before:-inset-x-1 before:-inset-y-2.5 sm:before:hidden transition-colors focus-visible:ring-2 focus-visible:ring-success focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed',
        dims.track, checked ? 'bg-success' : mixed ? 'bg-success/45' : 'bg-line', dim && !checked && 'opacity-60', disabled && 'opacity-70',
      )}
    >
      <span className={cx('rounded-full bg-white shadow transition-transform', dims.knob, on && dims.x)} />
    </button>
  );
}

const sameSet = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((x) => b.has(x));
