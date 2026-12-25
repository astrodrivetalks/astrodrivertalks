'use client';

import { useState } from 'react';

const API = (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

/** The picture inside an Avatar. If it can't be loaded, the initials behind it stay visible. */
export function Photo({ src }: { src: string }) {
  const [failed, setFailed] = useState<string>();
  if (failed === src) return null;
  return (
    // Not next/image: the address redirects to a link that changes, and the picture is already small.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src.startsWith('/') ? `${API}${src}` : src} alt="" loading="lazy" decoding="async" onError={() => setFailed(src)}
      ref={(el) => { if (el?.complete && el.currentSrc && !el.naturalWidth) setFailed(src); }} // failed before the page was interactive
      className="absolute inset-0 h-full w-full rounded-full object-cover" />
  );
}
