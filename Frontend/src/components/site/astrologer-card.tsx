'use client';

import Link from 'next/link';
import { MessageCircle, Phone, Video } from 'lucide-react';
import type { PublicAstrologer } from '@/lib/site/data';
import { useIsOnline } from '@/lib/site/online';
import { Avatar, Badge, Stars } from '@/components/ui';
import { AI_MINUTES, formatMoney, humanize, LANGUAGE_NAMES } from '@/lib/format';

function lowestRate(a: PublicAstrologer) {
  const r = (['chat', 'audio', 'video'] as const).filter((t) => a.availability[t] && a.rates[t] > 0).map((t) => a.rates[t]);
  return r.length ? Math.min(...r) : 0;
}

export function AstrologerCard({ a }: { a: PublicAstrologer }) {
  const from = lowestRate(a);
  const online = useIsOnline(a._id, a.isOnline);
  return (
    <Link href={`/astrologers/${a.slug}`} className="group flex flex-col rounded-[var(--radius-card)] border border-line bg-surface p-5 transition hover:-translate-y-0.5 hover:border-ink-900/20 hover:shadow-[0_12px_30px_-18px_rgba(23,22,19,0.35)]">
      <div className="flex items-start gap-4">
        <Avatar name={a.displayName} photo={a.photoUrl} size={56} online={online} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-display text-base font-semibold text-ink-900">{a.displayName}</h3>
            {a.isAi && <Badge>AI</Badge>}
            {a.freeChat && a.availability.chat && a.rates.chat > 0 && <Badge tone="success">Free chat</Badge>}
            {a.featured && <Badge tone="primary">Top</Badge>}
          </div>
          <p className="mt-0.5 line-clamp-2 text-sm text-ink-600">{a.headline}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-1.5">
        {a.specializations.slice(0, 3).map((s) => <span key={s} className="rounded-full bg-fundo px-2.5 py-1 text-xs font-medium text-ink-800">{humanize(s)}</span>)}
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-4 text-xs text-ink-600">
        <div><dt>Rating</dt><dd className="mt-0.5"><Stars value={a.rating} /></dd></div>
        {a.isAi
          ? <div><dt>Type</dt><dd className="mt-0.5 font-ui text-sm font-semibold text-ink-900">AI</dd></div>
          : <div><dt>Experience</dt><dd className="mt-0.5 font-ui text-sm font-semibold text-ink-900">{a.experienceYears} yrs</dd></div>}
        <div><dt>Speaks</dt><dd className="mt-0.5 truncate font-ui text-sm font-semibold text-ink-900">{a.languages.map((l) => LANGUAGE_NAMES[l] ?? l).join(', ')}</dd></div>
      </dl>
      <div className="mt-auto flex items-center justify-between pt-4">
        <p className="text-sm text-ink-600">
          {from > 0 ? <>From <span className="font-ui text-base font-semibold text-ink-900 tabular">{formatMoney(a.isAi ? from * AI_MINUTES : from)}</span>/{a.isAi ? `${AI_MINUTES} min` : 'min'}</> : 'Pricing on request'}
        </p>
        <span className="flex gap-1.5 text-ink-600" aria-label="Available modes">
          {a.availability.chat && <MessageCircle size={16} aria-label="Chat" />}
          {a.availability.audio && <Phone size={16} aria-label="Call" />}
          {a.availability.video && <Video size={16} aria-label="Video" />}
        </span>
      </div>
      <span className={`mt-4 flex h-10 items-center justify-center rounded-full text-sm font-semibold transition-colors ${online ? 'bg-primary-500 text-ink-900 group-hover:bg-primary-400' : 'border border-line text-ink-900 group-hover:bg-fundo'}`}>
        {online ? 'Book Consulting Now' : 'Book Consulting'}
      </span>
    </Link>
  );
}
