'use client';

import { useSearchParams } from 'next/navigation';
import { Plus } from 'lucide-react';
import { getResource, openTab, withVisibleTabs } from '@/lib/admin/resources';
import { can, moduleKey, seesUserType } from '@/lib/permissions';
import { useSession } from '@/components/session/session-provider';
import { ButtonLink } from '@/components/ui';
import { humanize } from '@/lib/format';

/** "New …" button, shown only when the module allows creating and the signed-in user has Write permission. On a list with tabs it creates what the open tab shows. */
export function NewButton({ slug, size = 'md' }: { slug: string; size?: 'sm' | 'md' }) {
  const { user } = useSession();
  const search = useSearchParams();
  const found = getResource(slug);
  const r = found && withVisibleTabs(found, (type) => seesUserType(user, type));
  if (!r || r.canCreate === false || !r.fields || !can(user, moduleKey(r.api), 'WRITE')) return null;
  const tabs = r.filters?.find((f) => f.tabs);
  const type = tabs && openTab(tabs, search.get(tabs.key));
  if (type === 'super_admin' && user?.userType !== 'super_admin') return null; // the API refuses it
  return <ButtonLink href={`/admin/${r.slug}/new${type ? `?type=${type}` : ''}`} size={size}><Plus size={size === 'sm' ? 16 : 18} aria-hidden /> New {(type ? humanize(type) : r.singular).toLowerCase()}</ButtonLink>;
}
