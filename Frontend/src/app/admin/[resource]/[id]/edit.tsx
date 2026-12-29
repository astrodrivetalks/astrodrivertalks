'use client';

import { useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { UNLINKED_ASTROLOGER_FIELDS, formFields, getResource, isShown, listHref, recordHref, withVisibleTypes, type Field, type ResourceConfig } from '@/lib/admin/resources';
import { deleteQuestion, deleteResource, photoErrors, saveResource, saveUnlinkedAstrologer, type FormState } from '@/app/actions/admin';
import { QueryView } from '@/components/session/query-view';
import { toApiError } from '@/lib/api/browser';
import { useApi } from '@/lib/api/use-api';
import { Alert, Button, Card, EmptyState, Skeleton, StatusBadge } from '@/components/ui';
import { AstrologerRedirect, Redirect, editsInUserManagement } from '@/components/admin/astrologer-redirect';
import { PhotoEditor } from '@/components/photo-editor';
import { PageHeader } from '@/components/admin/page-header';
import { ResourceForm } from '@/components/admin/resource-form';
import { useRefOptions, type RefOptions } from '@/components/admin/ref-options';
import { Cell, getPath } from '@/components/admin/cell';
import { TicketThread } from '@/components/admin/ticket-thread';
import { formatDateTime } from '@/lib/format';
import { can, moduleKey, seesUserType } from '@/lib/permissions';
import { useSession } from '@/components/session/session-provider';
import { FormMessage } from '@/components/ui/form';
import { MfaReset } from '@/components/admin/mfa-reset';
import { RoleEditView } from '@/components/admin/role-editor';

function Summary({ r, record }: { r: ResourceConfig; record: Record<string, unknown> }) {
  return (
    <Card className="p-6">
      <h2 className="mb-4 text-sm font-semibold tracking-wide text-ink-600 uppercase">Details</h2>
      <dl className="space-y-3 text-sm">
        {r.columns.filter((c) => isShown(c, (k) => record[k])).map((c) => (
          <div key={c.key} className="flex items-start justify-between gap-4">
            <dt className="text-ink-600">{c.label}</dt>
            <dd className="min-w-0 text-right [overflow-wrap:anywhere]"><Cell row={record} col={c} /></dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-line pt-3"><dt className="text-ink-600">Created</dt><dd>{formatDateTime(record.createdAt as string)}</dd></div>
        {record.updatedAt ? <div className="flex justify-between gap-4"><dt className="text-ink-600">Updated</dt><dd>{formatDateTime(record.updatedAt as string)}</dd></div> : null}
        <div className="flex justify-between gap-4"><dt className="text-ink-600">ID</dt><dd className="font-mono text-xs">{String(record._id)}</dd></div>
      </dl>
    </Card>
  );
}

export function EditView({ slug, id }: { slug: string; id: string }) {
  const account = useSearchParams().get('account');
  const { user } = useSession();
  if (slug === 'roles') return <RoleEditView id={id} />;
  if (slug === 'staff' && account === 'none') return <UnlinkedAstrologerView id={id} />;
  if (slug === 'astrologers' && editsInUserManagement(user)) return <AstrologerRedirect id={id} />;
  if (slug === 'customers') return <Redirect to={recordHref(slug, id)} />;
  return <GenericEditView slug={slug} id={id} />;
}

/** The account and the profile share one email and mobile. The profile's value is used where the account has none. */
function withAstrologer(account: Record<string, unknown>, profile?: Record<string, unknown> | null) {
  if (!profile) return account;
  return { ...account, email: account.email || profile.email, mobile: account.mobile || profile.phone, astrologer: profile };
}
/** The profile's email or mobile where it differs, from before they were shared, so the admin can choose which to keep. */
const otherValues = (record: Record<string, unknown>) => Object.fromEntries(
  [['email', 'astrologer.email'], ['mobile', 'astrologer.phone']].map(([f, p]) => [f, getPath(record, p)]).filter(([f, v]) => v && v !== record[f as string]),
) as Record<string, string>;

/** A customer opened in User Management keeps their type unless it is changed, and may have signed up without an email. */
const forCustomer = (fields?: Field[]) => fields?.map((f) => (
  f.name === 'userType' ? { ...f, options: ['customer', ...f.options!] } : f.name === 'email' ? { ...f, required: false } : f));

function GenericEditView({ slug, id }: { slug: string; id: string }) {
  const r = getResource(slug)!;
  const { user } = useSession();
  const replied = useSearchParams().get('replied');
  const q = useApi<Record<string, unknown>>(`/admin/${r.api}/${id}`);
  const editable = !!r.fields && r.canEdit !== false && can(user, moduleKey(r.api), 'WRITE');
  const deletable = r.canDelete !== false && can(user, moduleKey(r.api), 'DELETE');
  const withProfile = slug === 'staff' && editable && can(user, 'ASTROLOGERS', 'WRITE');
  const allFields = formFields(r, withProfile);
  const fields = useMemo(() => (slug === 'staff' ? withVisibleTypes(allFields, (type) => seesUserType(user, type)) : allFields), [slug, allFields, user]);
  const profile = useApi<Record<string, unknown> | null>(withProfile ? `/admin/users/${id}/astrologer` : null); // null: no profile yet
  const refOptions = useRefOptions(fields);
  const ready = !!refOptions && (!withProfile || profile.data !== undefined);
  const record = useMemo(() => (q.data && ready ? withAstrologer(q.data, profile.data) : undefined), [q.data, profile.data, ready]);
  const notFound = <Card><EmptyState title={`${r.singular} not found`} description="It may have been deleted." /></Card>;
  if (q.error?.status === 400) return notFound;
  return (
    <QueryView q={{ ...q, error: q.error ?? profile.error, data: record }} skeleton={<Skeleton className="h-[480px]" />} notFound={notFound}>
      {(data) => <Edit r={r} fields={slug === 'staff' && data.userType === 'customer' ? forCustomer(fields) : fields} id={id} record={data} editable={editable} deletable={deletable} refOptions={refOptions!} replied={!!replied} />}
    </QueryView>
  );
}

/** An astrologer without a sign-in account, in the same form as the others. */
function UnlinkedAstrologerView({ id }: { id: string }) {
  const r = getResource('staff')!;
  const { user } = useSession();
  const q = useApi<Record<string, unknown>>(`/admin/users/astrologer/${id}`);
  const refOptions = useRefOptions(UNLINKED_ASTROLOGER_FIELDS);
  const editable = can(user, 'USERS', 'WRITE') && can(user, 'ASTROLOGERS', 'WRITE');
  const record = useMemo(() => q.data && refOptions && { _id: q.data._id, createdAt: q.data.createdAt, updatedAt: q.data.updatedAt, name: q.data.displayName, userType: 'astrologer', status: 'no_account', astrologer: q.data }, [q.data, refOptions]);
  const empty = (title: string, description: string) => <Card><EmptyState title={title} description={description} /></Card>;
  if (q.error?.status === 409) return empty('This astrologer has an account', 'Open it from the User Management list.');
  const notFound = empty('Astrologer not found', 'It may have been deleted.');
  if (q.error?.status === 400) return notFound;
  return (
    <QueryView q={{ ...q, data: record || undefined }} skeleton={<Skeleton className="h-[480px]" />} notFound={notFound}>
      {(data) => (
        <Edit r={r} fields={UNLINKED_ASTROLOGER_FIELDS} id={id} record={data} values={{ ...data, status: 'active' }} editable={editable} deletable={false} refOptions={refOptions!} replied={false}
          action={saveUnlinkedAstrologer.bind(null, id, UNLINKED_ASTROLOGER_FIELDS)}
          notice="This astrologer has no sign-in account yet. Add an email to create it with the details below. Without an email, only the astrologer profile is saved." />
      )}
    </QueryView>
  );
}

/** The names of an account's roles, for its details. Undefined when there is one this person may not see. */
function rolesOf(record: Record<string, unknown>, refOptions: RefOptions) {
  const ids = Array.isArray(record.roleIds) ? record.roleIds.map((x) => String((x as { _id?: string })?._id ?? x)) : undefined;
  const found = (refOptions.roleIds ?? []).filter((o) => ids?.includes(o.value)).map((o) => ({ code: o.code ?? '', name: o.label }));
  return found.length || ids?.length === 0 ? found : undefined;
}

function DeleteCard({ r, id, name, userType }: { r: ResourceConfig; id: string; name: string; userType?: unknown }) {
  const [error, setError] = useState<string>();
  return (
    <Card className="p-6">
      <h2 className="mb-2 text-sm font-semibold text-ink-900">Delete {r.singular.toLowerCase()}</h2>
      <p className="mb-4 text-sm text-ink-600">{r.api === 'users' ? 'This blocks sign-in and hides the account. It can be restored later.' : 'This permanently removes the record. It is recorded in the audit log.'}</p>
      {error && <div className="mb-3"><FormMessage error={error} /></div>}
      <form action={async () => { if (!window.confirm(deleteQuestion(r.api, name))) return; setError(undefined); try { await deleteResource(r.slug, id, userType); } catch (e) { setError(toApiError(e).message); } }}>
        <Button variant="danger" size="sm" type="submit"><Trash2 size={16} /> Delete</Button>
      </form>
    </Card>
  );
}

function Edit({ r, fields, id, record, values = record, editable, deletable, refOptions, replied, action, notice }: { values?: Record<string, unknown>; action?: (prev: FormState, fd: FormData) => Promise<FormState>; notice?: string; r: ResourceConfig; fields?: Field[]; id: string; record: Record<string, unknown>; editable: boolean; deletable: boolean; refOptions: RefOptions; replied: boolean }) {
  const { user } = useSession();
  const title = String(getPath(record, r.titleKey) ?? r.singular);
  // An astrologer has one photo for the account and the profile. Without an account, the record is the profile.
  const isAccount = r.api === 'users' && record.status !== 'no_account';
  const hasPhoto = editable && (r.api === 'users' || r.api === 'astrologers') && (!isAccount || record.userType !== 'astrologer' || can(user, 'ASTROLOGERS', 'WRITE'));
  const photo = (record.photoUrl ?? getPath(record, 'astrologer.photoUrl')) as string | undefined;

  return (
    <>
      <PageHeader
        title={title}
        description={r.singular}
        crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.label, href: listHref(r.slug, record.userType) }, { label: title }]}
        actions={record.status !== undefined ? <StatusBadge value={record.status} /> : undefined}
      />
      {replied && <div className="mb-4"><Alert tone="success">Reply sent to the customer.</Alert></div>}
      {!photo && photoErrors.has(id) && <div className="mb-4"><Alert tone="warning">{title} was created, but the photo wasn’t saved: {photoErrors.get(id)!.replace(/\.$/, '')}. You can add it again on this page.</Alert></div>}
      {notice && <div className="mb-4"><Alert tone="info">{notice}</Alert></div>}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          {fields ? (
            <Card className="p-4 sm:p-6 md:p-8">
              {hasPhoto && <div className="mb-6"><PhotoEditor path={`/admin/${isAccount ? 'users' : 'astrologers'}/${id}/photo`} name={title} photo={photo} hint="Shown in a circle next to the name. Saved straight away, without Save changes." /></div>}
              {/* The key reloads a form kept in memory once its record has changed, so old values can't overwrite newer ones. */}
              <ResourceForm key={`${record.updatedAt}|${getPath(record, 'astrologer.updatedAt')}`} readOnly={!editable} fields={fields} values={values} otherValues={otherValues(record)} action={action ?? saveResource.bind(null, r.slug, id, fields)} cancelHref={listHref(r.slug, record.userType)} isEdit refOptions={refOptions} />
            </Card>
          ) : (
            <Card className="p-6"><pre className="overflow-x-auto text-xs text-ink-800">{JSON.stringify(record, null, 2)}</pre></Card>
          )}
          {r.slug === 'tickets' && <TicketThread id={id} canReply={editable} messages={(record.messages as never[]) ?? []} />}
        </div>
        <div className="space-y-6">
          <Summary r={r} record={{ ...record, photoUrl: photo, roles: rolesOf(record, refOptions) }} />
          {r.api === 'users' && !!record.mfaEnabledAt && user?.userType === 'super_admin' && <MfaReset userId={id} enabledAt={String(record.mfaEnabledAt)} />}
          {deletable && !!r.fields && !(r.api === 'users' && (record.status === 'deleted' || id === user?.id)) && (
            <DeleteCard r={r} id={id} name={title} userType={record.userType} />
          )}
        </div>
      </div>
    </>
  );
}
