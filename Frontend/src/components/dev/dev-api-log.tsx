'use client';

import { useEffect } from 'react';

interface Entry {
  id: number; at: number; source: 'server' | 'proxy'; method: string; url: string;
  status: number | 'ERR'; ms: number; request?: unknown; response?: unknown;
}

const KEY = 'adt-dev-api-log-last';

/**
 * Dev only: prints every backend call the Next.js server made into the Chrome console
 * (DevTools → Console, filter "API"). Rendered by the root layout only when NODE_ENV is development.
 */
export function DevApiLog() {
  useEffect(() => {
    const last = sessionStorage.getItem(KEY);
    const es = new EventSource(`/dev/api-log${last ? `?after=${last}` : ''}`);
    console.info('%cAPI%c Logging backend calls made by the Next.js server (dev only).', badge('#1f1f1f', '#f7ca45'), '');
    es.onmessage = (msg) => {
      const e = JSON.parse(msg.data) as Entry;
      sessionStorage.setItem(KEY, String(e.id));
      const ok = typeof e.status === 'number' && e.status < 400;
      const color = e.status === 'ERR' || (typeof e.status === 'number' && e.status >= 500) ? '#c0392b' : ok ? '#1e8449' : '#b9770e';
      const time = new Date(e.at).toLocaleTimeString();
      console.groupCollapsed(
        `%cAPI%c %c${e.status}%c ${e.method} ${e.url} %c${e.ms}ms · ${e.source} · ${time}`,
        badge('#1f1f1f', '#f7ca45'), '', `color:${color};font-weight:700`, 'font-weight:600', 'color:#888',
      );
      if (e.request !== undefined) console.log('request', e.request);
      console.log('response', e.response);
      console.groupEnd();
    };
    return () => es.close();
  }, []);
  return null;
}

const badge = (bg: string, fg: string) => `background:${bg};color:${fg};padding:1px 6px;border-radius:4px;font-weight:700`;
