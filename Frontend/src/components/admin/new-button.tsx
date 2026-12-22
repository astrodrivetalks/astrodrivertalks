'use client';

import { Plus } from 'lucide-react';
import { getResource } from '@/lib/admin/resources';
import { can, moduleKey } from '@/lib/permissions';
import { useSession } from '@/components/session/session-provider';
import { ButtonLink } from '@/components/ui';

/** "New …" button, shown only when the module allows creating and the signed-in user has Write permission. */
export function NewButton({ slug, size = 'md' }: { slug: string; size?: 'sm' | 'md' }) {
  const { user } = useSession();
  const r = getResource(slug);
  if (!r || r.canCreate === false || !r.fields || !can(user, moduleKey(r.api), 'WRITE')) return null;
  return <ButtonLink href={`/admin/${r.slug}/new`} size={size}><Plus size={size === 'sm' ? 16 : 18} aria-hidden /> New {r.singular.toLowerCase()}</ButtonLink>;
}
