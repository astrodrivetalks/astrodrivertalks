'use client';

type Router = { push: (url: string) => void; replace: (url: string) => void };
let router: Router | null = null;

/** Registered by <SessionProvider> so plain async form handlers can navigate like next/navigation. */
export const setRouter = (r: Router | null) => { router = r; };

export function go(url: string, opts: { replace?: boolean } = {}) {
  if (!router) { window.location.assign(url); return; }
  if (opts.replace) router.replace(url); else router.push(url);
}
