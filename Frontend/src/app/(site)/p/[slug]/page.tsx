import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getContentPage } from '@/lib/site/data';
import { PageHero } from '@/components/site/section';
import { formatDate } from '@/lib/format';

export function generateStaticParams() {
  return [{ slug: 'terms' }, { slug: 'privacy' }, { slug: 'refund-policy' }];
}

async function load(slug: string) {
  const p = await getContentPage(slug);
  if (!p) notFound();
  return p;
}

export async function generateMetadata({ params }: PageProps<'/p/[slug]'>): Promise<Metadata> {
  const p = await getContentPage((await params).slug).catch(() => null);
  return { title: p?.seoTitle ?? p?.title ?? 'Page', description: p?.seoDescription };
}

export default async function ContentPage({ params }: PageProps<'/p/[slug]'>) {
  const page = await load((await params).slug);
  return (
    <main>
      <PageHero eyebrow={`Updated ${formatDate(page.updatedAt)}`} title={page.title} />
      <article className="mx-auto w-full max-w-3xl px-5 py-10 leading-relaxed whitespace-pre-line text-ink-800">{page.body}</article>
    </main>
  );
}
