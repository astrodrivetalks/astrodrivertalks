import Link from 'next/link';
import type { ReactNode } from 'react';
import { Alert } from '@/components/ui';
import type { AstrologerProfile } from '@/lib/account/types';

const MODES = ['chat', 'audio', 'video'] as const;
const Support = ({ children }: { children: ReactNode }) => <Link href="/account/support" className="font-semibold underline underline-offset-4">{children}</Link>;

/** The one thing, if any, that stops customers from booking this astrologer. */
export function ProfileNotice({ p }: { p: AstrologerProfile }) {
  const text = p.status === 'pending' ? <>Your profile is being reviewed. Customers can find and book you once it’s approved.</>
    : p.status !== 'approved' ? <>Your profile is {p.status}, so customers can’t book you. <Support>Contact support</Support> if you have questions.</>
      : !MODES.some((m) => p.availability?.[m]) ? <>All consultation modes are off, so customers can’t book you. Turn on at least one under <Link href="/account/consultations" className="font-semibold underline underline-offset-4">Consultations</Link>.</>
        : !MODES.some((m) => p.availability?.[m] && (p.rates?.[m] ?? 0) > 0) ? <>The modes you offer have no rate yet, so customers can’t book you. <Support>Ask support</Support> to set your rates.</>
          : null;
  return text && <div className="mb-5"><Alert>{text}</Alert></div>;
}

export const NoProfile = () => <Alert>Your account isn’t linked to an astrologer profile yet. Ask an administrator to link it.</Alert>;
