import Link from 'next/link';

export function Logo({ href = '/', light = false }: { href?: string; light?: boolean }) {
  return (
    <Link href={href} className="flex items-center gap-2.5" aria-label="Astro Drive Talks home">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-500 text-lg text-ink-900" aria-hidden>✦</span>
      <span className={`font-display text-lg leading-none font-bold tracking-tight ${light ? 'text-white' : 'text-ink-900'}`}>
        Astro<span className="font-medium">DriveTalks</span>
      </span>
    </Link>
  );
}
