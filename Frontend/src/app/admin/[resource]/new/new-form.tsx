'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { NEW_ASTROLOGER, Redirect, editsInUserManagement } from '@/components/admin/astrologer-redirect';
import { defaultRefs, formFields, getResource, listHref, newHref, typeForRole, withVisibleTypes, type Field } from '@/lib/admin/resources';
import { humanize } from '@/lib/format';
import { can, seesUserType } from '@/lib/permissions';
import { useSession } from '@/components/session/session-provider';
import { saveResource } from '@/app/actions/admin';
import { Card, Skeleton } from '@/components/ui';
import { PageHeader } from '@/components/admin/page-header';
import { ResourceForm } from '@/components/admin/resource-form';
import { useRefOptions } from '@/components/admin/ref-options';
import { RoleNewView } from '@/components/admin/role-editor';

export function NewForm({ slug }: { slug: string }) {
  const { user } = useSession();
  if (slug === 'roles') return <RoleNewView />;
  if (slug === 'astrologers' && editsInUserManagement(user)) return <Redirect to={NEW_ASTROLOGER} />;
  if (slug === 'customers') return <Redirect to={newHref(slug)} />;
  return <GenericNewForm slug={slug} />;
}

/** Which new records can have a profile photo. In User Management it depends on the account type. */
const PHOTO: Record<string, true | string[]> = { staff: ['astrologer', 'customer'], astrologers: true };

/** User Management can also add a customer. Every new account needs an email and a mobile; older ones may lack one. */
const forNewUser = (fields?: Field[]) => fields?.map((f) => (
  f.name === 'userType' ? { ...f, options: [...f.options!, 'customer'] } : f.name === 'email' || f.name === 'mobile' ? { ...f, required: true } : f));

/** The New customer form: always a customer, with the Customer role saved without showing it. */
const onlyCustomer = (fields?: Field[]) => fields?.map((f) => (
  f.name === 'userType' ? { ...f, label: 'Account type', options: ['customer'], rolesField: undefined } : f.name === 'roleIds' ? { ...f, hidden: true } : f));

function GenericNewForm({ slug }: { slug: string }) {
  const r = getResource(slug)!;
  const { user } = useSession();
  const withProfile = can(user, 'ASTROLOGERS', 'WRITE');
  const search = useSearchParams();
  const asked = search.get('type');
  const askedRole = search.get('role');
  const fields = useMemo(() => {
    const all = formFields(r, withProfile);
    if (slug !== 'staff') return all;
    const allowed = withVisibleTypes(forNewUser(all), (type) => seesUserType(user, type));
    return asked === 'customer' && seesUserType(user, 'customer') ? onlyCustomer(allowed) : allowed;
  }, [r, slug, withProfile, asked, user]);
  const refOptions = useRefOptions(fields);
  // User Management: the role chosen in the list is ticked, with the account type it belongs to.
  const role = slug === 'staff' && !asked && askedRole ? refOptions?.roleIds?.find((o) => o.code === askedRole) : undefined;
  const type = slug === 'staff' ? fields?.find((f) => f.name === 'userType')?.options?.find((o) => o === (role ? typeForRole(role) : asked)) : undefined;
  const values = useMemo(() => {
    const roles = fields?.find((f) => f.defaultBy);
    return type && roles && refOptions ? { userType: type, [roles.name]: role ? [role.value] : defaultRefs(roles, refOptions[roles.name] ?? [], type) } : undefined;
  }, [type, role, fields, refOptions]);
  const title = `New ${(type ? humanize(type) : r.singular).toLowerCase()}`;
  return (
    <>
      <PageHeader title={title} crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.label, href: listHref(r.slug, type) }, { label: 'New' }]} />
      <Card className="max-w-4xl p-4 sm:p-6 md:p-8">
        {refOptions ? (
          <ResourceForm key={`${type ?? ''}|${role?.value ?? ''}`} values={values} fields={fields!} action={saveResource.bind(null, r.slug, null, fields)} cancelHref={listHref(r.slug, type)} isEdit={false} photoFor={PHOTO[slug]} refOptions={refOptions} />
        ) : <Skeleton className="h-96" />}
      </Card>
    </>
  );
}
