'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { Clock, LogOut, Plus } from 'lucide-react';
import { NotFoundCard, QueryView } from '@/components/session/query-view';
import { useSession } from '@/components/session/session-provider';
import { AccountTitle } from '@/components/site/account-title';
import { Alert, Avatar, Button, ButtonLink, Card, Skeleton, StatusBadge } from '@/components/ui';
import { apiFetch, invalidate, toApiError } from '@/lib/api/browser';
import { openSessionSocket } from '@/lib/api/session-socket';
import { useApi } from '@/lib/api/use-api';
import type { ChatMessage, SessionDetails, SessionState } from '@/lib/account/types';
import { AI_MINUTES, formatMoney, formatDateTime, humanize } from '@/lib/format';
import { can } from '@/lib/permissions';
import { Chat } from './chat';
import { MoreTime } from './more-time';
import { SharedDetails } from './shared-details';

// The call library is large, so it loads only when someone joins a call.
const Call = dynamic(() => import('./call').then((m) => m.Call), { ssr: false, loading: () => <Skeleton className="aspect-video" /> });

const SYNC_MS = 2_500;
const LOW_MS = 2 * 60_000;
const WAIT_AFTER_MS = 15 * 60_000;
const OPEN = ['confirmed', 'in_progress'];
const KIND = { chat: 'chat', audio: 'call', video: 'video call' } as const;
const messageId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
type CallAccess = { url: string; token: string };

export function SessionView({ id }: { id: string }) {
  const valid = /^[a-f\d]{24}$/i.test(id);
  const q = useApi<SessionDetails>(valid ? `/me/consultations/${id}` : null);
  const notFound = <NotFoundCard title="Consultation not found" />;
  if (!valid) return notFound;
  return <QueryView q={q} skeleton={<Skeleton className="h-[480px]" />} notFound={notFound}>{(d) => <Session details={d} />}</QueryView>;
}

function Session({ details: d }: { details: SessionDetails }) {
  const { user } = useSession();
  const [live, setLive] = useState<{ call: CallAccess | null } | null>(null);
  const [ended, setEnded] = useState<SessionState | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const moreTime = useRef<HTMLDialogElement>(null);
  const [added, setAdded] = useState<number>();
  const onEnded = useCallback((s: SessionState) => { setLive(null); setEnded(s); invalidate(); }, []);

  async function join() {
    setBusy(true); setError(undefined);
    try { setLive({ call: (await apiFetch<{ call: CallAccess | null }>(`/me/consultations/${d._id}/join`, { method: 'POST' })).call }); }
    catch (e) { setError(toApiError(e).message); }
    setBusy(false);
  }

  const s = ended ?? d;
  // Beside the live view and not in it, so a payment under way is not lost when the time runs out.
  const more = d.role === 'customer' && <MoreTime d={d} live={!!live} dialog={moreTime} onAdded={setAdded} />;
  const addTime = () => moreTime.current?.showModal();
  if (live) return <>{more}<Live details={d} call={live.call} added={added} onAddTime={addTime} onLeave={() => { setLive(null); invalidate(); }} onEnded={onEnded} /></>;
  return (
    <>
      {more}
      <AccountTitle title={`${humanize(KIND[d.type])} with ${d.otherName}`} sub={`${s.freeLeft !== undefined ? 'Free chat' : `${d.durationMinutes} minutes`} · ${d.code}`} action={<StatusBadge value={s.status} />} />
      <WithDetails d={d}>
        {OPEN.includes(s.status) ? <Lobby d={d} canJoin={can(user, 'APP_CONSULTATIONS', 'WRITE')} busy={busy} error={error} onJoin={join} /> : <Finished d={d} status={s.status} onContinue={addTime} />}
      </WithDetails>
    </>
  );
}

// ───────── Before joining ─────────

function Lobby({ d, canJoin, busy, error, onJoin }: { d: SessionDetails; canJoin: boolean; busy: boolean; error?: string; onJoin: () => void }) {
  const now = useNow(10_000);
  const early = !!d.opensAt && now < new Date(d.opensAt).getTime();
  return (
    <Card className="flex flex-col items-center gap-4 p-8 text-center">
      <Avatar name={d.otherName} photo={d.otherPhotoUrl} size={72} />
      <div>
        <p className="font-display text-xl font-semibold text-ink-900">{d.otherName}</p>
        {d.scheduledAt && <p className="mt-1 text-sm text-ink-600">Scheduled for {formatDateTime(d.scheduledAt)}</p>}
      </div>
      <p className="max-w-md text-sm text-ink-600">
        {d.freeLeft !== undefined ? (d.role === 'astrologer' ? `Free chat: the customer can send ${d.freeLeft} messages for free. You are paid only if they pay to go on.` : `You have ${d.freeLeft} free ${d.freeLeft === 1 ? 'chat' : 'chats'}. ${d.ai ? `${d.otherName} is an AI, not a person.` : `Please wait here for ${d.otherName} to join.`}`) : d.startedAt ? 'This session has started. The time keeps running until you rejoin.' : d.ai ? `The ${d.durationMinutes} minutes start when you join. ${d.otherName} is an AI, not a person.` : `The ${d.durationMinutes} minutes start when you are both here.`}
        {d.type !== 'chat' && ` Your browser will ask to use your ${d.type === 'video' ? 'camera and microphone' : 'microphone'}.`}
      </p>
      {!d.callsReady && <Alert tone="warning">Audio and video calls are not set up yet. Please contact support.</Alert>}
      {error && <Alert tone="danger">{error}</Alert>}
      {canJoin && d.callsReady && (
        <Button size="lg" onClick={onJoin} disabled={busy || early}>{busy ? 'Joining…' : d.startedAt ? `Rejoin ${KIND[d.type]}` : `Join ${KIND[d.type]}`}</Button>
      )}
      {early && <p className="text-xs text-ink-600">You can join from {formatDateTime(d.opensAt!)}.</p>}
    </Card>
  );
}

const hasDetails = (d: SessionDetails) => d.birthProfiles.length > 0 || !!d.notes;

/** The question and birth details stay in view on the right; below the session on small screens. */
function WithDetails({ d, children }: { d: SessionDetails; children: ReactNode }) {
  if (!hasDetails(d)) return children;
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">{children}</div>
      <aside aria-label="Question and customer details" className="min-w-0 lg:sticky lg:top-24 lg:max-h-[calc(100dvh-10rem)] lg:self-start lg:overflow-y-auto lg:rounded-[var(--radius-card)]">
        <SharedDetails d={d} />
      </aside>
    </div>
  );
}

function Finished({ d, status, onContinue }: { d: SessionDetails; status: string; onContinue: () => void }) {
  // For a while after the end, the astrologer hears when the customer pays to continue, and the customer when the astrologer is free.
  const recent = status === 'completed' && !d.nextId && !!d.endedAt;
  useEffect(() => {
    if (!recent) return;
    const until = new Date(d.endedAt!).getTime() + WAIT_AFTER_MS;
    const t = setInterval(() => { if (Date.now() > until) clearInterval(t); else if (document.visibilityState === 'visible') invalidate(); }, 10_000);
    return () => clearInterval(t);
  }, [recent, d.endedAt]);
  const q = useApi<ChatMessage[]>(`/me/consultations/${d._id}/messages`);
  return (
    <div className="space-y-4">
      {d.nextId ? (
        <Alert tone="success" action={<ButtonLink href={`/account/consultations/${d.nextId}`} size="sm">Open session</ButtonLink>}>{d.role === 'customer' ? 'You paid to continue this session.' : `${d.otherName} paid for more time and is waiting for you.`}</Alert>
      ) : d.role === 'customer' && status === 'completed' && !!d.more && (
        <Alert tone="warning" action={<Button size="sm" onClick={onContinue}><Plus size={16} aria-hidden /> Pay and continue</Button>}>The time is over. You can pay again to continue with {d.otherName}.</Alert>
      )}
      <Alert tone="info" action={d.role === 'customer' && status === 'completed' ? <ButtonLink href="/account/consultations" size="sm" variant="outline">Leave a review</ButtonLink> : undefined}>
        {status === 'completed' ? 'This session is complete.' : `This session was ${humanize(status).toLowerCase()}.`}
      </Alert>
      <QueryView q={q} skeleton={<Skeleton className="h-64" />}>
        {(messages) => (messages.length ? <Card className="overflow-hidden"><Chat messages={messages} role={d.role} otherName={d.otherName} /></Card> : null)}
      </QueryView>
    </div>
  );
}

// ───────── Live ─────────

function Live({ details: d, call, added, onAddTime, onLeave, onEnded }: { details: SessionDetails; call: CallAccess | null; added?: number; onAddTime: () => void; onLeave: () => void; onEnded: (s: SessionState) => void }) {
  // For calls the session (and the paid time) starts only after the audio connection works.
  const [connected, setConnected] = useState(!call);
  const [state, setState] = useState<SessionState>(d);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [endsAt, setEndsAt] = useState<number>();
  const [offline, setOffline] = useState(false);
  const [error, setError] = useState<string>();
  const socket = useRef<ReturnType<typeof openSessionSocket>>(undefined);

  const add = useCallback((rows: ChatMessage[]) => {
    if (!rows.length) return;
    setMessages((old) => {
      const byId = new Map(old.map((m) => [m._id, m]));
      rows.forEach((m) => byId.set(m._id, m));
      return byId.size === old.length ? old : [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    });
  }, []);

  // Messages and state come over a WebSocket. While it can't connect (some networks block it), the page asks every few seconds.
  useEffect(() => {
    if (!connected) return;
    let alive = true;
    let running = false;
    let since: string | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const show = (session: SessionState, rows: ChatMessage[]) => {
      since = rows.at(-1)?.createdAt ?? since;
      add(rows);
      setState(session);
      setEndsAt(session.remainingMs === undefined ? undefined : Date.now() + session.remainingMs);
      setOffline(false);
      setError(undefined);
      if (!OPEN.includes(session.status)) onEnded(session);
    };
    const live = openSessionSocket(d._id, {
      onState: show,
      onMessage: (m) => add([m]),
      onUp: (up) => { clearTimeout(timer); if (!up) void poll(); },
    });
    socket.current = live;
    async function poll() {
      if (running || !alive || live.isUp()) return;
      running = true;
      clearTimeout(timer);
      try {
        const r = await apiFetch<{ session: SessionState; messages: ChatMessage[] }>(`/me/consultations/${d._id}/sync`, { method: 'POST', body: JSON.stringify({ since }) });
        if (!alive) return;
        if (live.isUp()) add(r.messages); // the socket has newer state by now
        else show(r.session, r.messages);
        if (!OPEN.includes(r.session.status)) return;
      } catch (e) {
        if (!alive) return;
        const err = toApiError(e);
        if (err.status >= 500) setOffline(true); // temporary: keep trying
        else { setError(err.message); if (err.status === 403 || err.status === 404) { live.close(); return; } }
      } finally { running = false; }
      if (alive && !live.isUp()) timer = setTimeout(poll, SYNC_MS);
    }
    timer = setTimeout(poll, 3_000); // a socket that neither opens nor fails
    const onVisible = () => { if (document.visibilityState === 'visible') void poll(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { alive = false; clearTimeout(timer); live.close(); socket.current = undefined; document.removeEventListener('visibilitychange', onVisible); };
  }, [connected, d._id, add, onEnded]);

  const free = state.freeLeft !== undefined;
  async function send(body: string) {
    const id = messageId();
    try { await socket.current!.send(id, body); return; }
    catch (e) { if (toApiError(e).status < 500) throw e; }
    // No socket, or it closed before confirming. The same id means the message is saved only once.
    add([await apiFetch<ChatMessage>(`/me/consultations/${d._id}/messages`, { method: 'POST', body: JSON.stringify({ id, body }) })]);
  }
  async function end() {
    if (!window.confirm(free ? 'End the free chat now? You can’t use the remaining free chats later.' : 'End the session now? The remaining minutes are not refunded.')) return;
    setError(undefined);
    try { onEnded(await apiFetch<SessionState>(`/me/consultations/${d._id}/end`, { method: 'POST' })); }
    catch (e) { setError(toApiError(e).message); }
  }

  // The price of more time is known only once the session runs, so the details loaded before that are read again.
  const needsPrice = d.role === 'customer' && state.status === 'in_progress' && !d.more;
  useEffect(() => { if (needsPrice) invalidate(); }, [needsPrice]);
  const canAddTime = d.role === 'customer' && state.status === 'in_progress' && !state.freeLeft;
  const freeOver = d.role === 'customer' && state.freeLeft === 0; // the astrologer can still answer the last message

  return (
    <WithDetails d={d}>
      <div className="space-y-4">
        <Card className="flex flex-wrap items-center gap-4 p-4">
          <Avatar name={d.otherName} photo={d.otherPhotoUrl} size={44} online={state.otherPresent} />
          <div className="min-w-36 flex-1">
            <h1 className="truncate font-semibold text-ink-900">{d.otherName}</h1>
            <p className="text-xs text-ink-600" role="status">{!connected ? 'Connecting…' : d.ai ? 'AI astrologer · can make mistakes' : state.otherPresent ? 'Here now' : state.startedAt ? 'Away' : `Waiting for ${d.otherName} to join`}</p>
          </div>
          {free ? <span role="status" className="font-ui text-sm font-semibold text-ink-900">{state.freeLeft} free {state.freeLeft === 1 ? 'chat' : 'chats'} left</span> : <Countdown endsAt={endsAt} minutes={d.durationMinutes} />}
          {canAddTime && !free && <Button size="sm" onClick={onAddTime}><Plus size={16} aria-hidden /> Add time</Button>}
          <Button variant="outline" size="sm" onClick={onLeave}><LogOut size={16} aria-hidden /> Leave</Button>
          {d.role === 'customer' && state.status === 'in_progress' && <Button variant="danger" size="sm" onClick={end}>End session</Button>}
        </Card>
        {d.role === 'astrologer' && state.freeLeft === 0 && <Alert tone="warning">The free chats are over. You can answer the last message; the customer can pay to go on.</Alert>}
        {freeOver && !state.typing && <Alert tone="warning" action={<Button size="sm" onClick={onAddTime}><Plus size={16} aria-hidden /> Pay and chat</Button>}>Your free chats are over. {d.more ? `Pay ${formatMoney(d.more.rateMinor * d.more.people * AI_MINUTES)} for ${AI_MINUTES} minutes to keep chatting.` : 'Pay to keep chatting.'}</Alert>}
        {!free && endsAt !== undefined && <TimeNotice endsAt={endsAt} added={added} onAddTime={canAddTime ? onAddTime : undefined} />}
        {offline && <Alert tone="warning">Connection problem. Reconnecting…</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        <div className={!call ? undefined : hasDetails(d) ? 'space-y-4' : 'grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]'}>
          {call && <Call access={call} type={d.type as 'audio' | 'video'} otherName={d.otherName} otherPhoto={d.otherPhotoUrl} onConnected={() => setConnected(true)} onLeave={onLeave} />}
          <Card className="overflow-hidden"><Chat messages={messages} role={d.role} otherName={d.otherName} typing={state.typing} onSend={freeOver ? undefined : send} /></Card>
        </div>
      </div>
    </WithDetails>
  );
}

/** Warns when the time is almost over, and confirms time that was added. */
function TimeNotice({ endsAt, added, onAddTime }: { endsAt: number; added?: number; onAddTime?: () => void }) {
  const left = endsAt - useNow(1_000);
  if (left <= LOW_MS && left > 0) {
    return <Alert tone="warning" action={onAddTime && <Button size="sm" onClick={onAddTime}><Plus size={16} aria-hidden /> Add time</Button>}>{onAddTime ? 'The time is almost over. Pay for more to go on without a break.' : 'The time is almost over. The customer can add more.'}</Alert>;
  }
  return added ? <Alert tone="success">{added} minutes added.</Alert> : null;
}

function Countdown({ endsAt, minutes }: { endsAt?: number; minutes: number }) {
  const now = useNow(1_000);
  const left = endsAt === undefined ? minutes * 60 : Math.max(0, Math.ceil((endsAt - now) / 1000));
  const low = endsAt !== undefined && left <= 60;
  return (
    <span className={`inline-flex items-center gap-1.5 font-ui text-lg font-semibold tabular ${low ? 'text-danger' : 'text-ink-900'}`} role="timer" aria-label={endsAt === undefined ? 'Time not started' : 'Time left'}>
      <Clock size={18} aria-hidden /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}
    </span>
  );
}

function useNow(everyMs: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), everyMs); return () => clearInterval(t); }, [everyMs]);
  return now;
}
