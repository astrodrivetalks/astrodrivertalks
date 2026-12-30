'use client';

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Send } from 'lucide-react';
import { Button, cx } from '@/components/ui';
import { toApiError } from '@/lib/api/browser';
import type { ChatMessage, SessionRole } from '@/lib/account/types';

const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });

/** Message list with a composer; without `onSend` it is a read-only transcript. */
export function Chat({ messages, role, otherName, typing, onSend }: { messages: ChatMessage[]; role: SessionRole; otherName: string; typing?: boolean; onSend?: (body: string) => Promise<void> }) {
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight }); }, [messages.length, typing]);

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    const body = draft.trim();
    if (!body || busy || !onSend) return;
    setBusy(true); setError(undefined);
    try { await onSend(body); setDraft(''); } catch (err) { setError(toApiError(err).message); } // the text stays, to try again
    setBusy(false);
  }
  const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void submit(); } };

  return (
    <section aria-label="Chat" className="flex h-[440px] flex-col">
      <ol ref={list} aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 && !typing && <li className="py-10 text-center text-sm text-ink-600">No messages yet.</li>}
        {messages.map((m) => {
          const mine = m.senderRole === role;
          return (
            <li key={m._id} className={cx('w-fit max-w-[85%] rounded-2xl px-4 py-2.5 text-sm text-ink-900', mine ? 'ml-auto bg-primary-100' : 'bg-fundo')}>
              <p className="break-words whitespace-pre-wrap">{m.body}</p>
              <p className="mt-1 text-xs text-ink-600">{mine ? 'You' : otherName} · {time.format(new Date(m.createdAt))}</p>
            </li>
          );
        })}
        {typing && <li className="w-fit rounded-2xl bg-fundo px-4 py-2.5 text-sm text-ink-600">{otherName} is typing…</li>}
      </ol>
      {onSend && (
        <form onSubmit={submit} className="border-t border-line p-3">
          {error && <p role="alert" className="mb-2 text-xs font-medium text-danger">{error}</p>}
          <div className="flex items-end gap-2">
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} rows={2} maxLength={2000} aria-label="Message" placeholder="Write a message…"
              className="min-w-0 flex-1 resize-none rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm focus:border-ink-900 focus:outline-none" />
            <Button type="submit" disabled={busy || !draft.trim()} aria-label="Send"><Send size={16} aria-hidden /></Button>
          </div>
        </form>
      )}
    </section>
  );
}
