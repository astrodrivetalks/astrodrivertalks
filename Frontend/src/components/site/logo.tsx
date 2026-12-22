import Image from 'next/image';
import Link from 'next/link';
import logo from '@/assets/logo.png';

/** Brand logo. The artwork has dark lettering, so on dark backgrounds it sits on a light chip. */
export function Logo({ href = '/', light = false, height = 40 }: { href?: string; light?: boolean; height?: number }) {
  const img = (
    <Image src={logo} alt="Astro Drive Talks" loading="eager" style={{ height, width: 'auto' }} sizes={`${Math.ceil((height * logo.width) / logo.height)}px`} />
  );
  return (
    <Link href={href} className={light ? 'inline-flex rounded-2xl bg-white px-3 py-2' : 'inline-flex shrink-0'}>
      {img}
    </Link>
  );
}
