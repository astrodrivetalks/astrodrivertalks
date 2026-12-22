import { api } from '@/lib/api/client';
import type { ZodiacSign } from '@/lib/api/types';

async function getSigns(): Promise<ZodiacSign[] | null> {
  try {
    return await api<ZodiacSign[]>('/master/zodiac-signs');
  } catch {
    return null;
  }
}

export default async function Home() {
  const signs = await getSigns();

  return (
    <main className="mx-auto w-full max-w-5xl px-6 py-16">
      <header className="mb-12">
        <p className="text-sm font-semibold tracking-wide text-[#D4A23A] uppercase">Astro Drive Talks</p>
        <h1 className="mt-2 text-4xl font-bold text-[#4B2C83]">Your guide to the stars</h1>
        <p className="mt-3 text-gray-600">Horoscope, Kundli and consultations with trusted astrologers.</p>
      </header>

      <section aria-labelledby="rasi-heading">
        <h2 id="rasi-heading" className="mb-4 text-xl font-semibold text-gray-900">
          Rasi (Zodiac signs)
        </h2>
        {signs === null ? (
          <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-amber-900">
            Couldn&apos;t reach the API. Start the backend with <code>npm run dev</code> in <code>Backend/</code>.
          </p>
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {signs.map((s) => (
              <li key={s.code} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <p className="text-lg font-semibold text-[#4B2C83]">{s.translations.ta}</p>
                <p className="text-sm text-gray-700">
                  {s.name} · {s.westernName}
                </p>
                <p className="mt-1 text-xs text-gray-500 capitalize">
                  {s.element} · lord {s.lordCode.toLowerCase()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
