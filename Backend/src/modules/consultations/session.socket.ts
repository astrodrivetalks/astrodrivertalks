import type { IncomingMessage, Server } from 'node:http';
import type { Duplex } from 'node:stream';
import mongoose, { type Types } from 'mongoose';
import { WebSocket, WebSocketServer } from 'ws';
import { z } from 'zod';
import { env } from '../../config/environment.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import { toAppError } from '../../shared/middleware/errorHandler.js';
import { objectId } from '../../shared/utils/zod.js';
import { allows, authorizeToken } from '../auth/auth.middleware.js';
import { watchOnline } from '../catalog/online.socket.js';
import { findTenant } from '../tenants/tenant.middleware.js';
import { ConsultationModel } from './consultation.model.js';
import { ConsultationMessageModel } from './message.model.js';
import * as sessions from './session.service.js';

/**
 * WebSocket for live sessions, at `/ws`. The rules (who may join, when time starts and ends) stay in session.service.
 *
 * The first frame signs in: { type: 'join', token, tenant, consultationId }. The token isn't in the URL, where it would be logged.
 *   to the server:   { type: 'message', id, body }      id: 24 hex characters made by the client, so a retry is saved once
 *   to the client:   { type: 'state', session, messages } on joining, on changes and every few seconds
 *                    { type: 'message', message }       a new message; for its sender this is also the confirmation
 *                    { type: 'error', id, code, message }
 * A first frame { type: 'watch', tenant } needs no sign-in: it only shows who is online (catalog/online.socket.ts).
 * Close codes: 4401 sign in again, 4403 refused. Clients that can't use a socket call POST /me/consultations/:id/sync instead.
 */
const TICK_MS = 8_000; // well under the time after which a silent person counts as away
const JOIN_WITHIN_MS = 10_000;
const MESSAGES_PER_MINUTE = 120;

const joinFrame = z.object({ type: z.literal('join'), token: z.string().min(1).max(8_000), tenant: z.string().max(100).optional(), consultationId: objectId.toLowerCase() });
const watchFrame = z.object({ type: z.literal('watch'), tenant: z.string().max(100).optional() });
const messageFrame = z.object({ type: z.literal('message'), id: objectId.toLowerCase(), body: z.string().trim().min(1).max(2000) });

interface Client {
  ws: WebSocket; ctx: { tenantId: Types.ObjectId; userId: string }; consultationId: string; token: string;
  role?: sessions.Role; since?: Date; answered: boolean; timer?: NodeJS.Timeout;
}

const rooms = new Map<string, Set<Client>>();

const send = (ws: WebSocket, data: unknown) => { if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data)); };

function closeFor(ws: WebSocket, err: unknown) {
  const e = toAppError(err);
  if (e.statusCode >= 500) logger.error({ err }, 'Session socket failed');
  ws.close(e.statusCode >= 500 ? 1011 : e.statusCode === 401 ? 4401 : 4403, e.code);
}

/** Checked on every message and tick, so a sign-out, suspension or role change applies to open sockets too. */
async function authorize(tenantId: Types.ObjectId, token: string) {
  const auth = await authorizeToken(tenantId, token);
  if (!allows(auth, 'APP_CONSULTATIONS.WRITE')) throw AppError.forbidden();
  return auth;
}

// ───────── Delivery ─────────

// Two people can be connected to different server instances. The database reports changes to all of them.
let changes: ReturnType<typeof mongoose.connection.watch> | undefined;
let retry: NodeJS.Timeout | undefined;

function watchChanges() {
  if (changes || retry || !rooms.size) return;
  const messages = ConsultationMessageModel.collection.name;
  const stream = mongoose.connection.watch(
    [{ $match: { operationType: { $in: ['insert', 'update'] }, 'ns.coll': { $in: [messages, ConsultationModel.collection.name] } } }],
    { fullDocument: 'updateLookup' },
  );
  changes = stream;
  stream.on('change', (e) => {
    if (!('fullDocument' in e) || !e.fullDocument || !('ns' in e)) return;
    const doc = e.fullDocument;
    if ('coll' in e.ns && e.ns.coll === messages) deliver(String(doc.consultationId), sessions.publicMessage(doc as sessions.StoredMessage));
    else for (const c of rooms.get(String(doc._id)) ?? []) if (c.role) send(c.ws, { type: 'state', session: sessions.view(doc as sessions.Consultation, c.role), messages: [] });
  });
  stream.on('error', (err) => {
    // Until it is back, messages from other instances arrive with the next tick.
    logger.warn({ err }, 'Session change stream stopped');
    stream.close().catch(() => undefined);
    if (changes !== stream) return;
    changes = undefined;
    retry = setTimeout(() => { retry = undefined; watchChanges(); }, 5_000);
    retry.unref();
  });
}

function deliver(consultationId: string, message: ReturnType<typeof sessions.publicMessage>) {
  for (const c of rooms.get(consultationId) ?? []) send(c.ws, { type: 'message', message });
}

function leave(client: Client) {
  clearTimeout(client.timer);
  const room = rooms.get(client.consultationId);
  room?.delete(client);
  if (room && !room.size) rooms.delete(client.consultationId);
  if (!rooms.size && changes) { const s = changes; changes = undefined; s.close().catch(() => undefined); }
}

// ───────── One connection ─────────

/** Marks the person present, starts or completes the session, and sends the state with any missed messages. */
async function update(client: Client) {
  const { session, messages } = await sessions.sync(client.ctx, client.consultationId, client.since);
  client.role = session.role;
  client.since = messages.at(-1)?.createdAt ?? client.since;
  send(client.ws, { type: 'state', session, messages });
  if (session.status !== 'confirmed' && session.status !== 'in_progress') { client.ws.close(1000); return; }
  if (client.ws.readyState !== WebSocket.OPEN) return;
  clearTimeout(client.timer);
  // Ticks run here and not in the page, because browsers slow down timers of tabs in the background.
  client.timer = setTimeout(() => void tick(client), Math.min(TICK_MS, (session.remainingMs ?? TICK_MS) + 50));
  client.answered = false;
  client.ws.ping();
}

async function tick(client: Client) {
  if (!client.answered) return client.ws.terminate(); // the device is gone
  try { await authorize(client.ctx.tenantId, client.token); await update(client); } catch (err) { closeFor(client.ws, err); }
}

async function join(ws: WebSocket, host: string | undefined, frame: unknown): Promise<Client> {
  const { token, tenant, consultationId } = joinFrame.parse(frame);
  const { id: tenantId } = await findTenant(tenant, host);
  const { userId } = await authorize(tenantId, token);
  const client: Client = { ws, ctx: { tenantId, userId }, consultationId, token, answered: true };
  // Before anything else, so a reply or a disconnect while joining isn't missed.
  ws.on('pong', () => { client.answered = true; });
  ws.on('close', () => leave(client));
  // sync() refuses anyone who isn't one of the two people; only then is the client added to the room.
  await update(client);
  if (ws.readyState !== WebSocket.OPEN) return client;
  rooms.set(consultationId, (rooms.get(consultationId) ?? new Set()).add(client));
  watchChanges();
  // Catches what was saved between the first read and joining the room.
  const { messages } = await sessions.sync(client.ctx, consultationId, client.since);
  messages.forEach((message) => send(ws, { type: 'message', message }));
  return client;
}

const sent = new Map<string, { count: number; until: number }>();
function assertRate(userId: string) {
  const now = Date.now();
  let w = sent.get(userId);
  if (!w || w.until <= now) {
    if (sent.size > 5_000) sent.clear();
    sent.set(userId, (w = { count: 0, until: now + 60_000 }));
  }
  if (++w.count > MESSAGES_PER_MINUTE) throw new AppError(429, 'RATE_LIMITED', 'You are sending messages too fast. Please wait a moment.');
}

async function receive(client: Client, frame: unknown) {
  const { id, body } = messageFrame.parse(frame);
  try {
    await authorize(client.ctx.tenantId, client.token);
    assertRate(client.ctx.userId);
    const message = await sessions.send(client.ctx, client.consultationId, body, id);
    send(client.ws, { type: 'message', message });
    deliver(client.consultationId, message); // at once on this instance; clients ignore repeats
  } catch (err) {
    const e = toAppError(err);
    if (e.statusCode === 401) return closeFor(client.ws, err); // the client signs in again and resends
    send(client.ws, { type: 'error', id, code: e.code, message: e.message });
  }
}

function onConnection(ws: WebSocket, req: IncomingMessage) {
  let client: Client | undefined;
  let watching = false;
  let waiting = 0;
  let queue = Promise.resolve(); // one frame at a time, in the order they came
  const late = setTimeout(() => ws.close(4401, 'JOIN_TIMEOUT'), JOIN_WITHIN_MS);
  ws.on('error', () => ws.terminate());
  ws.on('close', () => clearTimeout(late));
  ws.on('message', (data, binary) => {
    if (binary || waiting >= 50) return ws.close(1008);
    waiting++;
    queue = queue.then(async () => {
      if (ws.readyState !== WebSocket.OPEN) return;
      if (watching) return ws.close(1008); // nothing more is expected
      const frame: unknown = JSON.parse(String(data));
      if (client) return receive(client, frame);
      clearTimeout(late);
      const host = req.headers.host?.replace(/:\d+$/, '').toLowerCase();
      const watch = watchFrame.safeParse(frame);
      if (watch.success) {
        watching = true;
        return watchOnline(ws, (await findTenant(watch.data.tenant, host)).id);
      }
      client = await join(ws, host, frame);
    }).catch((err) => (err instanceof SyntaxError || err instanceof z.ZodError ? ws.close(1008) : closeFor(ws, err))).finally(() => { waiting--; });
  });
}

// ───────── Server ─────────

const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
wss.on('connection', onConnection);

function refuse(socket: Duplex, status: string) { socket.end(`HTTP/1.1 ${status}\r\nConnection: close\r\nContent-Length: 0\r\n\r\n`); }

export function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer) {
  // Browsers always send Origin; mobile apps may not. CORS doesn't cover WebSockets, so it is checked here.
  const origin = req.headers.origin;
  if (origin && !env.CORS_ORIGINS.includes(origin)) return refuse(socket, '403 Forbidden');
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
}

/** Serves `/ws` on the API's own server. Returns a function that closes every socket, for a clean shutdown. */
export function attachSessionSockets(server: Server) {
  const path = `${env.API_PREFIX}/ws`;
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy());
    if (req.url?.split('?')[0] === path) handleUpgrade(req, socket, head);
    else refuse(socket, '404 Not Found');
  });
  return () => { for (const ws of wss.clients) ws.close(1012); setTimeout(() => { for (const ws of wss.clients) ws.terminate(); }, 1_000).unref(); };
}
