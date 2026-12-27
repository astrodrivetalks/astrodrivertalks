import type { ReactNode } from 'react';
import { BadgeCheck, Lock, Sparkles } from 'lucide-react';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="mx-auto grid grid-cols-1 w-full max-w-6xl flex-1 gap-10 px-4 py-8 sm:px-5 sm:py-14 lg:grid-cols-2 lg:items-center">
      <div className="hidden rounded-[28px] bg-ink-900 p-10 text-white lg:block">
        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-500 text-2xl text-ink-900" aria-hidden>✦</span>
        <p className="mt-8 font-display text-3xl leading-tight font-bold">Clarity for the questions that matter.</p>
        <ul className="mt-8 space-y-4 text-sm text-white/75">
          <li className="flex gap-3"><BadgeCheck size={20} className="text-primary-400" aria-hidden /> Every astrologer is KYC-verified and reviewed.</li>
          <li className="flex gap-3"><Lock size={20} className="text-primary-400" aria-hidden /> Your birth details and chats stay private.</li>
          <li className="flex gap-3"><Sparkles size={20} className="text-primary-400" aria-hidden /> Bonus credit on your first recharge with WELCOME20.</li>
        </ul>
      </div>
      <div className="mx-auto w-full max-w-md rounded-[var(--radius-card)] border border-line bg-surface p-5 sm:p-8">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
        <p className="mt-1.5 mb-7 text-sm text-ink-600">{subtitle}</p>
        {children}
      </div>
    </main>
  );
}
