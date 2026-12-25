'use client';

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
  if (slug === 'roles') return <RoleNewView />;
  return <GenericNewForm slug={slug} />;
}

function GenericNewForm({ slug }: { slug: string }) {
  const r = getResource(slug)!;
  const fields = formFields(r, can(useSession().user, 'ASTROLOGERS', 'WRITE'));
  const refOptions = useRefOptions(fields);
  return (
    <>
      <PageHeader title={`New ${r.singular.toLowerCase()}`} crumbs={[{ label: 'Admin', href: '/admin' }, { label: r.label, href: `/admin/${r.slug}` }, { label: 'New' }]} />
      <Card className="max-w-4xl p-6 md:p-8">
        {refOptions ? (
          <ResourceForm fields={fields!} action={saveResource.bind(null, r.slug, null, fields)} cancelHref={`/admin/${r.slug}`} isEdit={false} refOptions={refOptions} />
        ) : <Skeleton className="h-96" />}
      </Card>
    </>
  );
}
