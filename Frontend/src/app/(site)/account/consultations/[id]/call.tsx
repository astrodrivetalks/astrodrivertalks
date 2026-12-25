'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { ConnectionState, Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client';
import { Mic, MicOff, PhoneOff, Video, VideoOff, Volume2 } from 'lucide-react';
import { Alert, Avatar, Button, cx } from '@/components/ui';

interface Props {
  access: { url: string; token: string };
  type: 'audio' | 'video';
  otherName: string;
  otherPhoto?: string;
  onConnected: () => void;
  onLeave: () => void;
}

/** One-to-one audio or video call over LiveKit. Leaving the page disconnects it. */
export function Call({ access, type, otherName, otherPhoto, onConnected, onLeave }: Props) {
  const [room, setRoom] = useState<Room | null>(null);
  const [state, setState] = useState<ConnectionState>(ConnectionState.Connecting);
  const [mic, setMic] = useState(false);
  const [cam, setCam] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState<string>();
  const remote = useRef<HTMLVideoElement>(null);
  const local = useRef<HTMLVideoElement>(null);
  const sound = useRef<HTMLDivElement>(null);
  const connected = useEffectEvent(onConnected);

  useEffect(() => {
    let alive = true;
    const r = new Room({ adaptiveStream: true, dynacast: true });
    const on = <A extends unknown[]>(fn: (...a: A) => void) => (...a: A) => { if (alive) fn(...a); };
    const devices = on(() => { setMic(r.localParticipant.isMicrophoneEnabled); setCam(r.localParticipant.isCameraEnabled); });
    const showRemote = (track: RemoteTrack) => {
      if (track.kind === Track.Kind.Audio) sound.current?.append(track.attach());
      else if (remote.current) { track.attach(remote.current); setRemoteVideo(!track.isMuted); }
    };
    r.on(RoomEvent.ConnectionStateChanged, on((s) => setState(s)))
      .on(RoomEvent.TrackSubscribed, on(showRemote))
      .on(RoomEvent.TrackUnsubscribed, on((track: RemoteTrack) => {
        const els = track.detach();
        if (track.kind === Track.Kind.Audio) els.forEach((e) => e.remove()); else setRemoteVideo(false);
      }))
      .on(RoomEvent.TrackMuted, on((p, who) => { if (who !== r.localParticipant && p.kind === Track.Kind.Video) setRemoteVideo(false); devices(); }))
      .on(RoomEvent.TrackUnmuted, on((p, who) => { if (who !== r.localParticipant && p.kind === Track.Kind.Video) setRemoteVideo(true); devices(); }))
      .on(RoomEvent.LocalTrackPublished, on((p) => { if (p.source === Track.Source.Camera && local.current) p.track?.attach(local.current); devices(); }))
      .on(RoomEvent.LocalTrackUnpublished, devices)
      .on(RoomEvent.AudioPlaybackStatusChanged, on(() => setBlocked(!r.canPlaybackAudio)));

    (async () => {
      try { await r.connect(access.url, access.token); }
      catch { if (alive) setError('Could not connect the call. Check your internet connection, then leave and join again.'); return; }
      if (!alive) { void r.disconnect(); return; }
      setRoom(r);
      connected();
      try {
        await r.localParticipant.setMicrophoneEnabled(true);
        if (alive && type === 'video') await r.localParticipant.setCameraEnabled(true);
      } catch { if (alive) setError(deviceError(type)); }
      if (alive) devices();
    })();
    return () => { alive = false; void r.disconnect(); };
  }, [access.url, access.token, type]);

  async function toggle(what: 'mic' | 'cam') {
    if (!room) return;
    setError(undefined);
    const me = room.localParticipant;
    try {
      if (what === 'mic') await me.setMicrophoneEnabled(!mic); else await me.setCameraEnabled(!cam);
      setMic(me.isMicrophoneEnabled); setCam(me.isCameraEnabled);
    } catch { setError(deviceError(what === 'mic' ? 'audio' : 'video')); }
  }

  const dropped = !!room && state === ConnectionState.Disconnected;
  const round = 'h-12 w-12 px-0!';
  return (
    <section aria-label={type === 'video' ? 'Video call' : 'Call'} className="space-y-3">
      <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-[var(--radius-card)] bg-ink-900 text-white">
        <video ref={remote} autoPlay playsInline data-testid="remote-video" className={cx('h-full w-full object-contain', !remoteVideo && 'hidden')} />
        {!remoteVideo && (
          <div className="flex flex-col items-center gap-3">
            <Avatar name={otherName} photo={otherPhoto} size={88} />
            <p className="font-semibold">{otherName}</p>
          </div>
        )}
        {type === 'video' && <video ref={local} autoPlay playsInline muted aria-label="Your camera" className={cx('absolute right-3 bottom-3 w-1/4 max-w-44 -scale-x-100 rounded-xl border border-white/30 bg-black', !cam && 'hidden')} />}
        <p role="status" className="absolute top-3 left-3 rounded-full bg-black/50 px-3 py-1 text-xs">{dropped ? 'Disconnected' : state === ConnectionState.Connected ? 'Connected' : error && !room ? 'Not connected' : room ? 'Reconnecting…' : 'Connecting…'}</p>
        <div ref={sound} hidden />
      </div>
      {error && <Alert tone="danger">{error}</Alert>}
      {dropped && <Alert tone="warning">The call was disconnected. Leave and join again to continue.</Alert>}
      {blocked && <Alert tone="warning" action={<Button size="sm" onClick={() => room?.startAudio()}><Volume2 size={16} aria-hidden /> Turn on sound</Button>}>Your browser blocked the sound.</Alert>}
      <div className="flex justify-center gap-3">
        <Button variant={mic ? 'outline' : 'dark'} className={round} onClick={() => toggle('mic')} disabled={!room || dropped} aria-label={mic ? 'Mute microphone' : 'Unmute microphone'}>{mic ? <Mic size={20} aria-hidden /> : <MicOff size={20} aria-hidden />}</Button>
        {type === 'video' && <Button variant={cam ? 'outline' : 'dark'} className={round} onClick={() => toggle('cam')} disabled={!room || dropped} aria-label={cam ? 'Turn camera off' : 'Turn camera on'}>{cam ? <Video size={20} aria-hidden /> : <VideoOff size={20} aria-hidden />}</Button>}
        <Button variant="danger" className={round} onClick={onLeave} aria-label="Leave call"><PhoneOff size={20} aria-hidden /></Button>
      </div>
    </section>
  );
}

const deviceError = (type: 'audio' | 'video') =>
  `We can’t use your ${type === 'video' ? 'camera or microphone' : 'microphone'}. Allow access in your browser’s site settings, and check that no other app is using it.`;
