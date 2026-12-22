import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getContentPage, load } from '@/lib/site/data';
import { Suspense } from 'react';
import { Skeleton } from '@/components/ui';
import { PageHero } from '@/components/site/section';
import { formatDate } from '@/lib/format';

export function generateStaticParams() {
  return [{ slug: 'terms' }, { slug: 'privacy' }, { slug: 'refund-policy' }];
}

async function loadPage(slug: string) {
  const p = await load(() => getContentPage(slug));
  if (!p) notFound();
  return p;
}

export async function generateMetadata({ params }: PageProps<'/p/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const p = await load(() => getContentPage(slug)).catch(() => null);
  return { title: p?.seoTitle ?? p?.title ?? 'Page', description: p?.seoDescription };
}

async function PageContent({ params }: { params: Promise<{ slug: string }> }) {
  const page = await loadPage((await params).slug);
  return (
    <main>
      <PageHero eyebrow={`Updated ${formatDate(page.updatedAt)}`} title={page.title} />
      <article className="mx-auto w-full max-w-3xl px-5 py-10 leading-relaxed whitespace-pre-line text-ink-800">{page.body}</article>
    </main>
  );
}

export default function ContentPage({ params }: PageProps<'/p/[slug]'>) {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl px-5 py-16"><Skeleton className="h-72" /></div>}>
      <PageContent params={params} />
    </Suspense>
  );
}
