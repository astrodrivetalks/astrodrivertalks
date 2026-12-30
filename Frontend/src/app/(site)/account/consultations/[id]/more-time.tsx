'use client';

import { useState, type RefObject } from 'react';
import { PayDialog } from '@/components/site/pay-dialog';
import { cx } from '@/components/ui';
import { apiFetch, invalidate, toApiError } from '@/lib/api/browser';
import type { SessionDetails } from '@/lib/account/types';
import { AI_MINUTES, priceText } from '@/lib/format';
import { go } from '@/lib/nav';
import { payDirect } from '@/lib/payments/pay-session';

const MINUTES = [5, 10, 15, 30];
const AI_BLOCKS = [1, 2, 3, 6].map((n) => n * AI_MINUTES);

/** Pays for more time: added to the session while it runs, or as a new one with the same astrologer when it has ended. */
export function MoreTime({ d, live, dialog, onAdded }: { d: SessionDetails; live: boolean; dialog: RefObject<HTMLDialogElement | null>; onAdded: (minutes: number) => void }) {
  const [minutes, setMinutes] = useState(10);
  const { rateMinor, people } = d.more ?? { rateMinor: 0, people: 1 };
  const path = `/me/consultations/${d._id}/more`;
  return (
    <PayDialog dialog={dialog} title={live ? 'Add more time' : `Continue with ${d.otherName}`} sub={live ? 'The session goes on without a break.' : 'The new time starts when you are both there.'}
      amountMinor={rateMinor * people * minutes} stayOnPage={live} item={`${d._id}:${minutes}:${people}`}
      onPay={async (method, idempotencyKey, hide) => {
        if (method !== 'wallet') return payDirect(path, { minutes, pay: 'direct', idempotencyKey, ...(method === 'direct' ? {} : { provider: method }) }, hide);
        try { const r = await apiFetch<{ consultationId: string }>(path, { method: 'POST', body: JSON.stringify({ minutes, pay: 'wallet', idempotencyKey }) }); invalidate(); return r; }
        catch (e) { return { error: toApiError(e).message }; }
      }}
      onPaid={(id) => { if (id === d._id) onAdded(minutes); else go(`/account/consultations/${id}`); }}>
      <fieldset>
        <legend className="text-sm font-medium">Minutes</legend>
        <div className="mt-1.5 grid grid-cols-4 gap-2">
          {(d.ai ? AI_BLOCKS : MINUTES).map((m) => (
            <button key={m} type="button" onClick={() => setMinutes(m)} aria-pressed={minutes === m} aria-label={`${m} minutes`}
              className={cx('h-11 rounded-2xl border font-ui text-sm font-semibold tabular', minutes === m ? 'border-ink-900 bg-primary-100' : 'border-line text-ink-800 hover:bg-fundo')}>{m}</button>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-ink-600">{priceText(rateMinor, minutes, people, d.ai)}</p>
      </fieldset>
    </PayDialog>
  );
}
