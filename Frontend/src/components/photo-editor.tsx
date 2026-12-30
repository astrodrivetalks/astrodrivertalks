'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { apiFetch, invalidate, sessionRefresh, toApiError } from '@/lib/api/browser';
import { squarePhoto } from '@/lib/image';
import { Avatar, Button } from '@/components/ui';

/** Chooses a photo for an account that doesn't exist yet. The form uploads it once the account is created. */
export function PhotoPicker({ name, file, onChange }: { name: string; file?: File; onChange: (file?: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState<string>();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address must be released again, so it belongs to the effect
    setPreview(url);
    return () => { setPreview(undefined); URL.revokeObjectURL(url); };
  }, [file]);

  async function choose(picked: File) {
    setBusy(true); setError(undefined);
    try { onChange(await squarePhoto(picked)); } catch (e) { setError(toApiError(e).message); }
    setBusy(false);
  }
  return (
    <div className="flex items-center gap-4">
      <Avatar name={name} photo={preview} size={72} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink-900">Profile photo</p>
        <p className="mt-0.5 text-xs text-ink-600">Optional. Shown in a circle next to the name. Uploaded when you select Create.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <input ref={input} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-label="Profile photo"
            onChange={(e) => { const picked = e.target.files?.[0]; e.target.value = ''; if (picked) void choose(picked); }} />
          <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => input.current?.click()}><Camera size={16} aria-hidden /> {busy ? 'Preparing…' : file ? 'Change photo' : 'Add photo'}</Button>
          {file && <Button type="button" variant="danger" size="sm" disabled={busy} onClick={() => onChange(undefined)}><Trash2 size={16} aria-hidden /> Remove</Button>}
        </div>
        {error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
      </div>
    </div>
  );
}

/** Shows a profile photo with buttons to change or remove it (unless `removable` is false). `path` is the API route, e.g. /me/photo. */
export function PhotoEditor({ path, name, photo, title = 'Profile photo', hint, removable = true }: { path: string; name: string; photo?: string | null; title?: string; hint?: string; removable?: boolean }) {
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
          {photo && removable && <Button type="button" variant="danger" size="sm" disabled={busy} onClick={remove}><Trash2 size={16} aria-hidden /> Remove</Button>}
        </div>
        {message.error && <p role="alert" className="mt-2 text-xs font-medium text-danger">{message.error}</p>}
        {message.ok && <p role="status" className="mt-2 text-xs font-medium text-success">{message.ok}</p>}
      </div>
    </div>
  );
}
