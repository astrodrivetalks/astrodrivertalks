import type { Types } from 'mongoose';
import { AppError } from '../../shared/errors/AppError.js';
import { BirthProfileModel } from '../birth-profiles/birth-profile.model.js';
import { AstrologerModel } from '../catalog/catalog.models.js';
import { UserModel } from '../users/user.model.js';
import { CONSULTATION_STATUSES, ConsultationModel } from './consultation.model.js';
import { giveBackFree, replySoon } from './astrobot.service.js';
import { callAccess, callsConfigured, closeRoom } from './livekit.js';
import { moreRate } from './purchase.service.js';
import { ConsultationMessageModel } from './message.model.js';

/**
 * Live sessions (chat, audio, video) between a customer and an astrologer.
 *
 * While the session is open, sync() runs every few seconds for both sides: from the WebSocket (session.socket.ts), or
 * from POST /sync for clients without one. It reports who is there, returns new messages, and starts the paid time once
 * both are present, so nobody pays for waiting. The session completes when the time is up or when the customer ends it.
 */
type Ctx = { tenantId: Types.ObjectId; userId: string };
export type Role = 'customer' | 'astrologer';

const PRESENT_MS = 20_000; // without a sync for this long, a person counts as away
const SEEN_WRITE_MS = 5_000;
const EARLY_JOIN_MS = 10 * 60_000;
const OPEN: (typeof CONSULTATION_STATUSES)[number][] = ['confirmed', 'in_progress'];

/** The astrologer profiles an account signs in for (linked in Admin → Astrologers). */
export const astrologerIdsOf = async (ctx: Ctx) =>
  (await AstrologerModel.find({ tenantId: ctx.tenantId, userId: ctx.userId }, { _id: 1 }).lean()).map((a) => a._id);

async function load(ctx: Ctx, id: string) {
  const c = await ConsultationModel.findOne({ _id: id, tenantId: ctx.tenantId }).lean();
  const role: Role | undefined = !c ? undefined
    : String(c.customerId) === ctx.userId ? 'customer'
      : (await AstrologerModel.exists({ _id: c.astrologerId, tenantId: ctx.tenantId, userId: ctx.userId })) ? 'astrologer' : undefined;
  if (!c || !role) throw AppError.notFound('Consultation not found');
  return { c: await completeIfOver(c), role };
}
export type Consultation = NonNullable<Awaited<ReturnType<typeof findOne>>>;
const findOne = (id: Types.ObjectId) => ConsultationModel.findById(id).lean();

const present = (at?: Date | null) => !!at && Date.now() - at.getTime() < PRESENT_MS;

/** Marks a running session completed exactly once, whichever request gets there first. */
async function complete(c: Consultation, endedAt: Date, onlyIf: object = {}): Promise<Consultation> {
  const done = await ConsultationModel.findOneAndUpdate(
    { _id: c._id, status: 'in_progress', ...onlyIf }, { $set: { status: 'completed', endedAt } }, { returnDocument: 'after' },
  ).lean();
  if (!done) return (await findOne(c._id)) ?? c;
  await Promise.all([
    AstrologerModel.updateOne({ _id: c.astrologerId }, { $inc: { consultationCount: 1 } }),
    c.type === 'chat' ? undefined : closeRoom(String(c._id)),
  ]);
  return done;
}

// Only if the end is still the one that was read: the customer may just have paid for more time.
const completeIfOver = async (c: Consultation) =>
  c.status === 'in_progress' && c.endsAt && c.endsAt.getTime() <= Date.now() ? complete(c, c.endsAt, { endsAt: c.endsAt }) : c;

/** Completes sessions whose time ran out after both people had left. Called before a list is shown. */
export async function completeOverdue(filter: Record<string, unknown>) {
  const overdue = await ConsultationModel.find({ ...filter, status: 'in_progress', endsAt: { $lte: new Date() } }).limit(20).lean();
  await Promise.all(overdue.map(completeIfOver));
}

const opensAt = (c: Consultation) => (c.mode === 'scheduled' && c.scheduledAt ? new Date(c.scheduledAt.getTime() - EARLY_JOIN_MS) : null);

function assertOpen(c: Consultation) {
  if (!OPEN.includes(c.status)) throw AppError.conflict('This session has ended');
  const from = opensAt(c);
  if (from && from.getTime() > Date.now()) throw AppError.conflict('You can join from 10 minutes before the scheduled time');
}

export function view(c: Consultation, role: Role) {
  const running = c.status === 'in_progress' && !!c.endsAt;
  return {
    _id: String(c._id), code: c.code, type: c.type, status: c.status, role, durationMinutes: c.durationMinutes,
    scheduledAt: c.scheduledAt, opensAt: opensAt(c), startedAt: c.startedAt, endedAt: c.endedAt,
    /** Time left, not an end time, so a wrong clock on the device doesn't matter. Missing until both have joined. */
    remainingMs: running ? Math.max(0, c.endsAt!.getTime() - Date.now()) : undefined,
    otherPresent: present(role === 'customer' ? c.astrologerSeenAt : c.customerSeenAt),
    ai: !!c.ai, // the astrologer is AstroBot
    freeLeft: c.freeLeft ?? undefined, // free messages left; missing in a paid session
    typing: !!c.ai && !!c.aiReplyingUntil && c.aiReplyingUntil.getTime() > Date.now(),
  };
}

/** Everything the session page needs, before joining and afterwards. The birth details are the ones the customer chose to share; the astrologer
 * also sees them in the history of a completed session, but not of one that was cancelled or missed. */
export async function details(ctx: Ctx, id: string) {
  const { c, role } = await load(ctx, id);
  const shared = c.birthProfileIds?.length ? c.birthProfileIds : c.birthProfileId ? [c.birthProfileId] : [];
  const [more, next, astrologer, customer, birthProfiles] = await Promise.all([
    role === 'customer' ? moreRate(c) : null,
    c.status === 'completed' && c.endedAt ? ConsultationModel.findOne({ tenantId: c.tenantId, customerId: c.customerId, astrologerId: c.astrologerId, status: { $in: OPEN }, mode: 'instant', createdAt: { $gte: c.endedAt } }, { _id: 1 }).sort({ createdAt: -1 }).lean() : null,
    AstrologerModel.findById(c.astrologerId, { displayName: 1, photoUrl: 1 }).lean(),
    UserModel.findById(c.customerId, { name: 1, photoUrl: 1 }).lean(),
    role === 'astrologer' && shared.length && [...OPEN, 'completed'].includes(c.status)
      ? BirthProfileModel.find({ _id: { $in: shared }, tenantId: ctx.tenantId, userId: c.customerId, deletedAt: null }, { profileName: 1, relationship: 1, birthDetails: 1, birthPlace: 1 }).sort({ createdAt: 1 }).lean()
      : [],
  ]);
  return {
    ...view(c, role), notes: c.notes, birthProfiles, birthProfile: birthProfiles[0] ?? null, // the single one is for clients from before several could be shared
    otherName: (role === 'customer' ? astrologer?.displayName : customer?.name) ?? (role === 'customer' ? 'Astrologer' : 'Customer'),
    otherPhotoUrl: (role === 'customer' ? astrologer : customer)?.photoUrl,
    more, // for the customer: the price of a minute more, when it can be bought
    nextId: next ? String(next._id) : null, // the customer paid to continue in this new session
    callsReady: c.type === 'chat' || callsConfigured(),
  };
}

/** Checks that the session is open and, for calls, returns the LiveKit address and token. */
export async function join(ctx: Ctx, id: string) {
  const { c, role } = await load(ctx, id);
  assertOpen(c);
  if (c.type === 'chat') return { ...view(c, role), call: null };
  if (!callsConfigured()) throw new AppError(503, 'CALLS_NOT_CONFIGURED', 'Audio and video calls are not set up yet. Please contact support.');
  const user = await UserModel.findById(ctx.userId, { name: 1 }).lean();
  return { ...view(c, role), call: callAccess(String(c._id), { identity: `${role}-${ctx.userId}`, name: user?.name ?? role }, c.type) };
}

export async function sync(ctx: Ctx, id: string, since?: Date) {
  let { c, role } = await load(ctx, id);
  if (OPEN.includes(c.status)) {
    assertOpen(c);
    const mine = role === 'customer' ? 'customerSeenAt' : 'astrologerSeenAt';
    const now = new Date();
    if (!c[mine] || now.getTime() - c[mine].getTime() > SEEN_WRITE_MS) {
      c = (await ConsultationModel.findOneAndUpdate({ _id: c._id }, { $set: { [mine]: now, ...(c.ai ? { astrologerSeenAt: now } : {}) } }, { returnDocument: 'after' }).lean()) ?? c;
    }
    if (!c.startedAt && OPEN.includes(c.status) && present(c.customerSeenAt) && present(c.astrologerSeenAt)) {
      const started = await ConsultationModel.findOneAndUpdate(
        { _id: c._id, status: { $in: OPEN }, startedAt: null },
        { $set: { status: 'in_progress', startedAt: now, endsAt: new Date(now.getTime() + c.durationMinutes * 60_000) } },
        { returnDocument: 'after' },
      ).lean();
      c = started ?? (await findOne(c._id)) ?? c;
    }
    replySoon(c); // AstroBot: the opening, or a reply that was interrupted
  }
  return { session: view(c, role), messages: await messages(c._id, since) };
}

export type StoredMessage = { _id: Types.ObjectId; senderRole: Role; body: string; createdAt: Date };
export const publicMessage = (m: StoredMessage) => ({ _id: String(m._id), senderRole: m.senderRole, body: m.body, createdAt: m.createdAt });

async function messages(consultationId: Types.ObjectId, since?: Date) {
  // Overlaps a little, so a message saved by a server with a slower clock isn't skipped. The page drops repeats by id.
  const filter = { consultationId, ...(since ? { createdAt: { $gt: new Date(since.getTime() - 10_000) } } : {}) };
  const rows = await ConsultationMessageModel.find(filter, { senderRole: 1, body: 1, createdAt: 1 }).sort({ createdAt: -1 }).limit(500).lean();
  return rows.reverse();
}

export async function transcript(ctx: Ctx, id: string) {
  return messages((await load(ctx, id)).c._id);
}

/** `messageId` comes from the client. Sending the same one again returns the saved message, so a retry never doubles it. */
export async function send(ctx: Ctx, id: string, body: string, messageId?: string) {
  const { c, role } = await load(ctx, id);
  const saved = messageId && (await ConsultationMessageModel.findOne({ _id: messageId, consultationId: c._id, senderId: ctx.userId }).lean());
  if (saved) return publicMessage(saved);
  assertOpen(c);
  const free = role === 'customer' && c.freeLeft != null;
  // Counted before saving, so messages sent at once can't get past the limit.
  if (free && !(await ConsultationModel.updateOne({ _id: c._id, freeLeft: { $gt: 0 } }, { $inc: { freeLeft: -1 } })).modifiedCount
    && (await findOne(c._id))?.freeLeft != null) throw new AppError(402, 'FREE_OVER', 'Your free chats are over. Pay to continue.'); // unless they paid just now
  const message = publicMessage(await ConsultationMessageModel.create({ ...(messageId ? { _id: messageId } : {}), tenantId: ctx.tenantId, consultationId: c._id, senderId: ctx.userId, senderRole: role, body }).catch(async (err) => { if (free) await giveBackFree(c._id); throw err; }));
  if (role === 'customer') replySoon(c);
  return message;
}

/** Only the customer can end early, because they have paid for the full time. The astrologer can leave and rejoin. */
export async function end(ctx: Ctx, id: string) {
  const { c, role } = await load(ctx, id);
  if (role !== 'customer') throw AppError.forbidden('Only the customer can end the session early');
  if (c.status === 'completed') return { before: c, after: c, view: view(c, role) };
  if (c.status !== 'in_progress') throw AppError.conflict('The session has not started. Cancel it instead to get a refund.');
  const after = await complete(c, new Date());
  return { before: c, after, view: view(after, role) };
}
