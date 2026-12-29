import mongoose, { type Types } from 'mongoose';
import { WebSocket } from 'ws';
import { logger } from '../../config/logger.js';
import { AstrologerModel } from './catalog.models.js';

/**
 * Who is online, live, for the public pages. Served on `/ws` (session.socket.ts) without signing in.
 *   to the server:   { type: 'watch', tenant }          as the first frame
 *   to the client:   { type: 'online', ids }            all online astrologers: at first, on changes and every BEAT_MS
 * Only ids are sent, of approved profiles: the same as the public list shows.
 */
const BEAT_MS = 25_000; // also catches changes missed while the change stream was down
const SETTLE_MS = 150; // several changes at once are sent as one
const MAX_WATCHERS = 5_000; // per server instance

interface Group { sockets: Map<WebSocket, { answered: boolean }>; last?: string }
const groups = new Map<string, Group>();
let watchers = 0;
let changes: ReturnType<typeof mongoose.connection.watch> | undefined;
let beat: NodeJS.Timeout | undefined;
let settle: NodeJS.Timeout | undefined;

const read = async (tenantId: string) =>
  JSON.stringify({ type: 'online', ids: (await AstrologerModel.find({ tenantId, status: 'approved', isOnline: true }, { _id: 1 }).sort({ _id: 1 }).lean()).map((a) => String(a._id)) });
const send = (ws: WebSocket, frame: string) => { if (ws.readyState === WebSocket.OPEN) ws.send(frame); };

/** Reads the list once per tenant and sends it to everyone, or only if it changed. */
async function publish(always: boolean) {
  for (const [tenantId, group] of groups) {
    try {
      const frame = await read(tenantId);
      if (!always && frame === group.last) continue;
      group.last = frame;
      for (const ws of group.sockets.keys()) send(ws, frame);
    } catch (err) { logger.warn({ err }, 'Online list could not be read'); }
  }
}

function start() {
  beat ??= setInterval(() => {
    for (const { sockets } of groups.values()) for (const [ws, s] of sockets) {
      if (!s.answered) { ws.terminate(); continue; } // the device is gone
      s.answered = false;
      ws.ping();
    }
    watchChanges();
    void publish(true);
  }, BEAT_MS).unref();
  watchChanges();
}

function watchChanges() {
  if (changes) return;
  const fields = ['isOnline', 'status'].map((f) => ({ [`updateDescription.updatedFields.${f}`]: { $exists: true } }));
  const stream = mongoose.connection.watch([{ $match: { 'ns.coll': AstrologerModel.collection.name, $or: [{ operationType: { $in: ['insert', 'replace', 'delete'] } }, ...fields] } }]);
  changes = stream;
  stream.on('change', () => { settle ??= setTimeout(() => { settle = undefined; void publish(false); }, SETTLE_MS); });
  stream.on('error', (err) => { // opened again with the next beat
    logger.warn({ err }, 'Online change stream stopped');
    stream.close().catch(() => undefined);
    if (changes === stream) changes = undefined;
  });
}

function stop() {
  clearInterval(beat);
  clearTimeout(settle);
  beat = settle = undefined;
  const s = changes;
  changes = undefined;
  s?.close().catch(() => undefined);
}

export async function watchOnline(ws: WebSocket, tenantId: Types.ObjectId) {
  if (ws.readyState !== WebSocket.OPEN) return;
  if (watchers >= MAX_WATCHERS) return ws.close(1013);
  const key = String(tenantId);
  const group = groups.get(key) ?? { sockets: new Map() };
  const state = { answered: true };
  groups.set(key, group);
  group.sockets.set(ws, state);
  watchers++;
  ws.on('pong', () => { state.answered = true; });
  ws.on('close', () => {
    watchers--;
    group.sockets.delete(ws);
    if (!group.sockets.size) groups.delete(key);
    if (!watchers) stop();
  });
  start();
  send(ws, await read(key));
}
