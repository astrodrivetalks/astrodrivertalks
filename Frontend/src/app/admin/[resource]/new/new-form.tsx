'use client';

import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { NEW_ASTROLOGER, Redirect, editsInUserManagement } from '@/components/admin/astrologer-redirect';
import { formFields, getResource, type Field } from '@/lib/admin/resources';
import { can } from '@/lib/permissions';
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
  return <GenericNewForm slug={slug} />;
}

const ASTROLOGER = { userType: 'astrologer' };
/** Which new records can have a profile photo. In User Management it depends on the account type. */
const PHOTO: Record<string, true | string[]> = { staff: ['astrologer', 'customer'], customers: true, astrologers: true };

/** User Management can also add a customer, who may have only a mobile number. */
const withCustomer = (fields?: Field[]) => fields?.map((f) => (
  f.name === 'userType' ? { ...f, options: [...f.options!, 'customer'] } : f.name === 'email' ? { ...f, optionalWhen: { field: 'userType', equals: 'customer' } } : f));

function GenericNewForm({ slug }: { slug: string }) {
  const r = getResource(slug)!;
  const withProfile = can(useSession().user, 'ASTROLOGERS', 'WRITE');
  const fields = useMemo(() => { const all = formFields(r, withProfile); return slug === 'staff' ? withCustomer(all) : all; }, [r, slug, withProfile]);
  const refOptions = useRefOptions(fields);
  const type = useSearchParams().get('type');
  const astrologer = slug === 'staff' && type === 'astrologer';
  const title = `New ${astrologer ? 'astrologer' : r.singular.toLowerCase()}`;
  return (
    <>
      <PageHeader title={title} crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.label, href: `/admin/${r.slug}` }, { label: 'New' }]} />
      <Card className="max-w-4xl p-6 md:p-8">
        {refOptions ? (
          <ResourceForm key={String(astrologer)} values={astrologer ? ASTROLOGER : undefined} fields={fields!} action={saveResource.bind(null, r.slug, null, fields)} cancelHref={`/admin/${r.slug}${astrologer ? '?userType=astrologer' : ''}`} isEdit={false} photoFor={PHOTO[slug]} refOptions={refOptions} />
        ) : <Skeleton className="h-96" />}
      </Card>
    </>
  );
}
