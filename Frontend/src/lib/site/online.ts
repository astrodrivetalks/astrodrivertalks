'use client';

import { useSyncExternalStore } from 'react';
import { API_URL, TENANT } from '@/lib/api/browser';

/**
 * Who is online, live (server: catalog/online.socket.ts). Every component on the page shares one connection, which opens
 * with the first and closes with the last. Without a connection, pages keep the status they were loaded with.
 */
const SILENT_MS = 60_000; // the server sends the list every 25 seconds
const HIDDEN_MS = 60_000; // a tab in the background doesn't keep a connection
const MAX_WAIT_MS = 60_000;

let ids: ReadonlySet<string> | null = null;
let ws: WebSocket | undefined;
let wait = 1_000;
let retry: ReturnType<typeof setTimeout> | undefined;
let silent: ReturnType<typeof setTimeout> | undefined;
let hidden: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: string[] | null) {
  if (next ? ids?.size === next.length && next.every((id) => ids!.has(id)) : !ids) return;
  ids = next && new Set(next);
  listeners.forEach((l) => l());
}

function connect() {
  clearTimeout(retry);
  if (ws || !listeners.size) return;
  const socket = (ws = new WebSocket(`${API_URL.replace(/^http/, 'ws')}/ws`));
  let worked = false;
  const alive = () => { clearTimeout(silent); silent = setTimeout(() => lost(), SILENT_MS); };
  const lost = () => {
    if (socket !== ws) return;
    disconnect();
    if (document.hidden) return; // opened again when the tab is shown
    // After a working connection (a restart, the server's time limit) reconnect soon; otherwise wait longer each time.
    wait = worked ? 1_000 : Math.min(wait * 2, MAX_WAIT_MS);
    retry = setTimeout(connect, wait * (0.5 + Math.random() / 2));
  };
  alive();
  socket.onopen = () => socket.send(JSON.stringify({ type: 'watch', tenant: TENANT }));
  socket.onmessage = (e) => {
    if (socket !== ws) return;
    alive();
    const f = JSON.parse(String(e.data)) as { type: string; ids: string[] };
    if (f.type === 'online') { worked = true; set(f.ids); }
  };
  socket.onclose = lost;
}

function disconnect() {
  clearTimeout(retry);
  clearTimeout(silent);
  const socket = ws;
  ws = undefined;
  socket?.close();
}

function onVisibility() {
  clearTimeout(hidden);
  if (document.hidden) hidden = setTimeout(disconnect, HIDDEN_MS);
  else connect();
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1) { document.addEventListener('visibilitychange', onVisibility); connect(); }
  return () => {
    listeners.delete(l);
    if (listeners.size) return;
    document.removeEventListener('visibilitychange', onVisibility);
    clearTimeout(hidden);
    disconnect();
    ids = null; // the next page starts from what the server sent with it
  };
}

/** Ids of the astrologers who are online, or null until the live list has arrived. */
export const useOnlineIds = () => useSyncExternalStore(subscribe, () => ids, () => null);

/** Whether this astrologer is online: live, or else as the page was loaded. */
export function useIsOnline(id: string, loaded: boolean) {
  const live = useOnlineIds();
  return live ? live.has(id) : loaded;
}
