'use client';

import { useSearchParams } from 'next/navigation';
import { NEW_ASTROLOGER, Redirect, editsInUserManagement } from '@/components/admin/astrologer-redirect';
import { formFields, getResource } from '@/lib/admin/resources';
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

function GenericNewForm({ slug }: { slug: string }) {
  const r = getResource(slug)!;
  const fields = formFields(r, can(useSession().user, 'ASTROLOGERS', 'WRITE'));
  const refOptions = useRefOptions(fields);
  const type = useSearchParams().get('type');
  const astrologer = slug === 'staff' && type === 'astrologer';
  const title = `New ${astrologer ? 'astrologer' : r.singular.toLowerCase()}`;
  return (
    <>
      <PageHeader title={title} crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.label, href: `/admin/${r.slug}` }, { label: 'New' }]} />
      <Card className="max-w-4xl p-6 md:p-8">
        {refOptions ? (
          <ResourceForm key={String(astrologer)} values={astrologer ? ASTROLOGER : undefined} fields={fields!} action={saveResource.bind(null, r.slug, null, fields)} cancelHref={`/admin/${r.slug}${astrologer ? '?userType=astrologer' : ''}`} isEdit={false} refOptions={refOptions} />
        ) : <Skeleton className="h-96" />}
      </Card>
    </>
  );
}
