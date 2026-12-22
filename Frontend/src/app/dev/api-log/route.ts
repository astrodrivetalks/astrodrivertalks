import { connection } from 'next/server';
import { DEV_API_LOG, onApiCall, recentApiCalls, type ApiCallEntry } from '@/lib/api/dev-log';

/** Dev only: Server-Sent Events feed of backend calls, consumed by <DevApiLog />. 404 in production. */
export async function GET(req: Request) {
  await connection();
  if (!DEV_API_LOG) return new Response('Not found', { status: 404 });

  const lastSeen = Number(req.headers.get('last-event-id') ?? new URL(req.url).searchParams.get('after') ?? NaN);
  const encoder = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const send = (e: ApiCallEntry) => {
        try { controller.enqueue(encoder.encode(`id: ${e.id}\ndata: ${JSON.stringify(e)}\n\n`)); } catch { cleanup(); }
      };
      for (const e of recentApiCalls(Number.isNaN(lastSeen) ? undefined : lastSeen)) send(e);
      const off = onApiCall(send);
      const ping = setInterval(() => { try { controller.enqueue(encoder.encode(': ping\n\n')); } catch { cleanup(); } }, 25_000);
      cleanup = () => { off(); clearInterval(ping); };
      req.signal.addEventListener('abort', () => { cleanup(); try { controller.close(); } catch {} });
    },
    cancel() { cleanup(); },
  });

  return new Response(stream, {
    headers: { 'content-type': 'text/event-stream', 'cache-control': 'no-store, no-transform', connection: 'keep-alive' },
  });
}
