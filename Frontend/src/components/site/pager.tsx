import Link from 'next/link';

export function Pager({ page, pages }: { page: number; pages: number }) {
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between border-t border-line px-6 py-4 text-sm">
      {page > 1 ? <Link href={`?page=${page - 1}`} className="font-semibold hover:underline">← Newer</Link> : <span />}
      <span className="text-ink-600">Page {page} of {pages}</span>
      {page < pages ? <Link href={`?page=${page + 1}`} className="font-semibold hover:underline">Older →</Link> : <span />}
    </nav>
  );
}
