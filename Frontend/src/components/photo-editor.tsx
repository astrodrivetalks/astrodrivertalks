'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { apiFetch, invalidate, sessionRefresh, toApiError } from '@/lib/api/browser';
import { squarePhoto } from '@/lib/image';
import { Avatar, Button } from '@/components/ui';

/** Shows a profile photo with buttons to change or remove it. `path` is the API route, e.g. /me/photo. */
export function PhotoEditor({ path, name, photo, title = 'Profile photo', hint }: { path: string; name: string; photo?: string | null; title?: string; hint?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error?: string; ok?: string }>({});
  useEffect(() => () => setMessage({}), []); // visited pages stay in memory: don't show an old message on return

  async function run(action: () => Promise<unknown>, ok: string) {
    setBusy(true); setMessage({});
    try {
      await action();
      invalidate();
      sessionRefresh(); // the header shows it too
      setMessage({ ok });
    } catch (e) {
      setMessage({ error: e instanceof Error ? e.message : toApiError(e).message });
    }
    setBusy(false);
  }
  const upload = (file: File) => run(async () => {
    const body = new FormData();
    body.append('file', await squarePhoto(file));
    await apiFetch(path, { method: 'PUT', body });
  }, 'Photo saved.');
  const remove = () => { if (window.confirm('Remove this photo?')) void run(() => apiFetch(path, { method: 'DELETE' }), 'Photo removed.'); };

  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} photo={photo} size={72} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink-900">{title}</p>
        {hint && <p className="mt-0.5 text-xs text-ink-600">{hint}</p>}
        <div className="mt-2 flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label={title}
            onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file); }} />
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}><Camera size={16} aria-hidden /> {busy ? 'Saving…' : photo ? 'Change photo' : 'Add photo'}</Button>
          {photo && <Button type="button" variant="danger" size="sm" disabled={busy} onClick={remove}><Trash2 size={16} aria-hidden /> Remove</Button>}
        </div>
        {message.error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{message.error}</p>}
        {message.ok && <p role="status" className="mt-2 text-xs font-medium text-success">{message.ok}</p>}
      </div>
    </div>
  );
}
