'use client';

import { deleteBirthProfile } from '@/app/actions/customer';
import { NotFoundCard, QueryView } from '@/components/session/query-view';
import { useSession } from '@/components/session/session-provider';
import { can } from '@/lib/permissions';
import { useApi } from '@/lib/api/use-api';
import type { BirthProfile } from '@/lib/account/types';
import { AccountTitle } from '@/components/site/account-title';
import { BirthProfileForm } from '@/components/site/birth-profile-form';
import { Button, Card, Skeleton } from '@/components/ui';

export function Edit({ id }: { id: string }) {
  const { user } = useSession();
  const canWrite = can(user, 'APP_BIRTH_PROFILES', 'WRITE');
  const valid = /^[a-f\d]{24}$/i.test(id);
  const q = useApi<BirthProfile>(valid ? `/birth-profiles/${id}` : null);
  if (!valid) return <NotFoundCard title="Profile not found" />;
  return (
    <QueryView q={q} skeleton={<Skeleton className="h-[600px]" />} notFound={<NotFoundCard title="Profile not found" />}>
      {(p) => (
        <>
          <AccountTitle title={p.profileName} sub={canWrite ? 'Edit birth details' : 'Birth details (view only)'} />
          <Card className="p-6"><BirthProfileForm profile={p} readOnly={!canWrite} /></Card>
          {can(user, 'APP_BIRTH_PROFILES', 'DELETE') && <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 border-danger/20 p-6">
            <div>
              <p className="font-semibold text-ink-900">Delete this profile</p>
              <p className="text-sm text-ink-600">Past consultations keep their own copy of the details.</p>
            </div>
            <form action={() => deleteBirthProfile(p._id)}><Button variant="danger">Delete profile</Button></form>
          </Card>}
        </>
      )}
    </QueryView>
  );
}
