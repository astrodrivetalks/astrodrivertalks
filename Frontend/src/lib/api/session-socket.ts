'use client';

import type { ChatMessage, SessionState } from '@/lib/account/types';
import { API_URL, TENANT, getAccessToken } from './browser';
import { ApiError } from './errors';

type Frame =
  | { type: 'state'; session: SessionState; messages: ChatMessage[] }
  | { type: 'message'; message: ChatMessage }
  | { type: 'error'; id: string; code: string; message: string };

interface Handlers {
  onState: (session: SessionState, messages: ChatMessage[]) => void;
  onMessage: (message: ChatMessage) => void;
  /** true when the server has accepted the connection, false when it is lost or could not be opened. */
  onUp: (up: boolean) => void;
}

const SILENT_MS = 20_000; // the server sends the state every 8 seconds
const MAX_WAIT_MS = 30_000;

/** Live connection to one consultation. It reconnects by itself until close() is called. */
export function openSessionSocket(consultationId: string, on: Handlers) {
  let ws: WebSocket | undefined;
  let up = false;
  let closed = false;
  let wait = 1_000;
  let renew = false; // the server refused the token
  let retry: ReturnType<typeof setTimeout>;
  let silent: ReturnType<typeof setTimeout>;
  const pending = new Map<string, { resolve: (m: ChatMessage) => void; reject: (e: ApiError) => void }>();

  const lost = () => new ApiError(503, 'SOCKET_LOST', 'The connection was lost.');
  const setUp = (value: boolean) => { if (up !== value) { up = value; on.onUp(value); } };

  async function connect() {
    clearTimeout(retry);
    const token = await getAccessToken(renew);
    renew = false;
    if (closed) return;
    if (!token) { on.onUp(false); return; }
    const socket = (ws = new WebSocket(`${API_URL.replace(/^http/, 'ws')}/ws`));
    const alive = () => { clearTimeout(silent); silent = setTimeout(() => drop(socket), SILENT_MS); };
    alive();
    socket.onopen = () => socket.send(JSON.stringify({ type: 'join', token, tenant: TENANT, consultationId }));
    socket.onmessage = (e) => {
      if (socket !== ws) return;
      alive();
      const f = JSON.parse(String(e.data)) as Frame;
      if (f.type === 'state') { wait = 1_000; setUp(true); on.onState(f.session, f.messages); }
      else if (f.type === 'message') { on.onMessage(f.message); pending.get(f.message._id)?.resolve(f.message); pending.delete(f.message._id); }
      else { pending.get(f.id)?.reject(new ApiError(400, f.code, f.message)); pending.delete(f.id); }
    };
    socket.onclose = (e) => { if (e.code === 4401) renew = true; drop(socket); };
  }

  function drop(socket: WebSocket) {
    if (socket !== ws) return;
    ws = undefined;
    clearTimeout(silent);
    socket.close();
    pending.forEach((p) => p.reject(lost()));
    pending.clear();
    if (closed) return;
    const wasUp = up;
    up = false;
    on.onUp(false);
    // After a working connection (a restart, an expired sign-in) reconnect at once; otherwise wait longer each time.
    if (!wasUp) wait = Math.min(wait * 2, MAX_WAIT_MS);
    retry = setTimeout(connect, wasUp ? 200 : wait);
  }

  void connect();
  return {
    isUp: () => up,
    send: (id: string, body: string) => new Promise<ChatMessage>((resolve, reject) => {
      if (!up || !ws) { reject(lost()); return; }
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ type: 'message', id, body }));
    }),
    close: () => { closed = true; clearTimeout(retry); clearTimeout(silent); if (ws) drop(ws); },
  };
}
