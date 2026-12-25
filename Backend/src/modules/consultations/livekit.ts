import jwt from 'jsonwebtoken';
import { env } from '../../config/environment.js';
import { logger } from '../../config/logger.js';

/**
 * LiveKit carries the audio and video of calls (https://docs.livekit.io). The browser connects to it directly with a
 * token signed here; the API never handles media. Works with LiveKit Cloud and with a self-hosted server.
 */
export const callsConfigured = () => !!(env.LIVEKIT_URL && env.LIVEKIT_API_KEY && env.LIVEKIT_API_SECRET);

const sign = (video: Record<string, unknown>, ttlSeconds: number, extra: { subject?: string; name?: string } = {}) =>
  jwt.sign({ video, ...(extra.name ? { name: extra.name } : {}) }, env.LIVEKIT_API_SECRET!, {
    issuer: env.LIVEKIT_API_KEY!, expiresIn: ttlSeconds, ...(extra.subject ? { subject: extra.subject } : {}),
  });

/** Lets one person into one room. Short-lived: it is only needed to connect, and a rejoin asks for a new one. */
export const callAccess = (room: string, person: { identity: string; name: string }, type: 'audio' | 'video') => ({
  url: env.LIVEKIT_URL!,
  token: sign({
    room, roomJoin: true, canSubscribe: true, canPublish: true, canPublishData: false,
    canPublishSources: type === 'video' ? ['microphone', 'camera'] : ['microphone'],
  }, 5 * 60, { subject: person.identity, name: person.name }),
});

/** Disconnects everyone when a call is over. Best effort: browsers also leave by themselves. */
export async function closeRoom(room: string) {
  if (!callsConfigured()) return;
  try {
    const res = await fetch(`${env.LIVEKIT_URL!.replace(/^ws/, 'http').replace(/\/+$/, '')}/twirp/livekit.RoomService/DeleteRoom`, {
      method: 'POST', signal: AbortSignal.timeout(3_000), body: JSON.stringify({ room }),
      headers: { 'content-type': 'application/json', authorization: `Bearer ${sign({ roomCreate: true, roomAdmin: true, room }, 60)}` },
    });
    if (!res.ok && res.status !== 404) logger.warn({ room, status: res.status }, 'LiveKit room was not closed'); // 404: nobody was in it
  } catch (err) {
    logger.warn({ err, room }, 'LiveKit room was not closed');
  }
}
