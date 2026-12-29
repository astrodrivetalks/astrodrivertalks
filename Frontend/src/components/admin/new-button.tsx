'use client';

import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { getResource, newHref, withVisibleRoles } from '@/lib/admin/resources';
import { can, moduleKey, seesUserType } from '@/lib/permissions';
import { useSession } from '@/components/session/session-provider';
import { ButtonLink } from '@/components/ui';
import { humanize } from '@/lib/format';

/** "New …" button, shown only when the module allows creating and the signed-in user has Write permission. In User Management the chosen role is already ticked in the form. */
export function NewButton({ slug, size = 'md' }: { slug: string; size?: 'sm' | 'md' }) {
  const { user } = useSession();
  const search = useSearchParams();
  const found = getResource(slug);
  const r = found && withVisibleRoles(found, (type) => seesUserType(user, type));
  if (!r || r.canCreate === false || !r.fields || !can(user, moduleKey(r.api), 'WRITE')) return null;
  const byRole = r.filters?.find((f) => f.roles);
  const type = byRole?.options.find((o) => o === search.get('userType'));
  const role = byRole && !type ? search.get('role') : null;
  if (type === 'super_admin' && user?.userType !== 'super_admin') return null; // the API refuses it
  return <ButtonLink href={`${newHref(r.slug)}${type ? `?type=${type}` : role ? `?role=${encodeURIComponent(role)}` : ''}`} size={size}><Plus size={size === 'sm' ? 16 : 18} aria-hidden /> New {(type ? humanize(type) : r.singular).toLowerCase()}</ButtonLink>;
}
