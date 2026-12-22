import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { ChevronLeft } from 'lucide-react';
import { authedApi } from '@/lib/api/authed';
import { ApiError } from '@/lib/api/client';
import type { BirthProfile } from '@/lib/account/types';
import { deleteBirthProfile } from '@/app/actions/customer';
import { AccountTitle } from '@/components/site/account-title';
import { BirthProfileForm } from '@/components/site/birth-profile-form';
import { Button, Card, Skeleton } from '@/components/ui';

export const metadata: Metadata = { title: 'Edit birth profile' };

async function Edit({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f\d]{24}$/i.test(id)) notFound();
  let p: BirthProfile;
  try {
    p = await authedApi<BirthProfile>(`/birth-profiles/${id}`, {}, `/account/profiles/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  return (
    <>
      <AccountTitle title={p.profileName} sub="Edit birth details" />
      <Card className="p-6"><BirthProfileForm profile={p} /></Card>
      <Card className="mt-6 flex flex-wrap items-center justify-between gap-4 border-danger/20 p-6">
        <div>
          <p className="font-semibold text-ink-900">Delete this profile</p>
          <p className="text-sm text-ink-600">Past consultations keep their own copy of the details.</p>
        </div>
        <form action={deleteBirthProfile.bind(null, p._id)}><Button variant="danger">Delete profile</Button></form>
      </Card>
    </>
  );
}

export default function EditProfilePage({ params }: PageProps<'/account/profiles/[id]'>) {
  return (
    <>
      <Link href="/account/profiles" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-ink-800 hover:text-ink-900"><ChevronLeft size={16} /> Birth profiles</Link>
      <Suspense fallback={<Skeleton className="h-[600px]" />}><Edit params={params} /></Suspense>
    </>
  );
}
