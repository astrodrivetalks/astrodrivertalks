import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeCheck, ChevronLeft, MapPin } from "lucide-react";
import { getAstrologer, type PublicAstrologer } from "@/lib/site/data";
import { connection } from "next/server";
import { LiveAvatar, OnlineBadge } from "@/components/site/online-status";
import { Avatar, Badge, Card, Skeleton, Stars } from "@/components/ui";
import {
  AI_MINUTES,
  formatDate,
  formatMoney,
  humanize,
  LANGUAGE_NAMES,
} from "@/lib/format";
import { BookingPanel } from "./booking-panel";

async function load(slug: string) {
  const d = await getAstrologer(slug);
  if (!d) notFound();
  return d;
}

export async function generateMetadata({
  params,
}: PageProps<"/astrologers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await getAstrologer(slug).catch(() => null);
  return d
    ? { title: d.astrologer.displayName, description: d.astrologer.headline }
    : { title: "Astrologer" };
}

/** Earliest bookable slot (30 min from now) as IST wall-clock for <input type="datetime-local">. */
function earliestSlotIST() {
  return new Date(Date.now() + (30 + 330) * 60_000).toISOString().slice(0, 16);
}

async function Booking({ a }: { a: PublicAstrologer }) {
  await connection(); // the earliest slot depends on the current time
  return (
    <BookingPanel
      slug={a.slug}
      minScheduleAt={earliestSlotIST()}
      astrologer={{
        id: a._id,
        name: a.displayName,
        isOnline: a.isOnline,
        isAi: a.isAi,
        freeChat: a.freeChat,
        rates: a.rates,
        availability: a.availability,
      }}
    />
  );
}

async function Content({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { astrologer: a, reviews } = await load(slug);
  const live = { _id: a._id, isOnline: a.isOnline };
  const modes = (["chat", "audio", "video"] as const).filter(
    (t) => a.availability[t] && a.rates[t] > 0,
  );

  return (
    <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        <Link
          href="/astrologers"
          className="inline-flex items-center gap-1 text-sm font-medium text-ink-800 hover:text-ink-900"
        >
          <ChevronLeft size={16} /> All astrologers
        </Link>
        <Card className="overflow-hidden">
          <div className="h-24 bg-primary-100" aria-hidden />
          <div className="-mt-12 px-6 pb-6">
            <div className="rounded-full border-4 border-surface bg-surface w-fit">
              <LiveAvatar
                a={live}
                name={a.displayName}
                photo={a.photoUrl}
                size={96}
              />
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <h1 className="font-display text-3xl font-bold tracking-tight text-ink-900">
                {a.displayName}
              </h1>
              {a.isAi ? (
                <Badge>AI astrologer</Badge>
              ) : (
                <BadgeCheck
                  size={22}
                  className="text-success"
                  aria-label="Verified"
                />
              )}
              <OnlineBadge a={live} />
            </div>
            <p className="mt-1 text-ink-600">{a.headline}</p>
            <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                [
                  "Rating",
                  <Stars key="r" value={a.rating} />,
                  `${a.reviewCount} reviews`,
                ],
                a.isAi
                  ? ["Type", "AI", "not a person"]
                  : ["Experience", `${a.experienceYears} years`, ""],
                [
                  "Sessions",
                  a.consultationCount.toLocaleString("en-IN"),
                  "completed",
                ],
                [
                  "Languages",
                  a.languages.map((l) => LANGUAGE_NAMES[l] ?? l).join(", "),
                  "",
                ],
              ].map(([k, v, s]) => (
                <div key={String(k)} className="rounded-2xl bg-fundo p-4">
                  <dt className="text-xs text-ink-600">{k}</dt>
                  <dd className="mt-1 font-ui text-base font-semibold text-ink-900">
                    {v}
                  </dd>
                  {s && <dd className="text-xs text-ink-600">{s}</dd>}
                </div>
              ))}
            </dl>
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-xl font-semibold text-ink-900">
            About
          </h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-ink-800">
            {a.bio || a.headline}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {a.specializations.map((s) => (
              <span
                key={s}
                className="rounded-full bg-primary-100 px-3 py-1 text-sm font-medium text-ink-900"
              >
                {humanize(s)}
              </span>
            ))}
          </div>
          {a.city && (
            <p className="mt-5 flex items-center gap-1.5 text-sm text-ink-600">
              <MapPin size={16} aria-hidden /> {a.city}
            </p>
          )}
        </Card>

        <Card className="p-6">
          <h2 className="font-display text-xl font-semibold text-ink-900">
            Reviews
          </h2>
          {reviews.length ? (
            <ul className="mt-4 divide-y divide-line">
              {reviews.map((r) => (
                <li key={r._id} className="py-4">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-2.5 font-semibold text-ink-900">
                      <Avatar name={r.customerName ?? "Customer"} size={36} />
                      {r.customerName ?? "Customer"}
                    </p>
                    {/* initials only: anyone can open this page */}
                    <span
                      className="text-sm text-warning"
                      aria-label={`${r.rating} out of 5`}
                    >
                      {"★".repeat(r.rating)}
                      <span className="text-line">
                        {"★".repeat(5 - r.rating)}
                      </span>
                    </span>
                  </div>
                  {r.comment && (
                    <p className="mt-1.5 text-sm text-ink-800">{r.comment}</p>
                  )}
                  <p className="mt-1 text-xs text-ink-600">
                    {formatDate(r.createdAt)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-ink-600">No reviews yet.</p>
          )}
        </Card>
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <Card className="p-6">
          <h2 className="font-display text-xl font-semibold text-ink-900">
            Book a session
          </h2>
          {modes.length > 0 && (
            <ul className="mt-4 mb-5 flex gap-2 text-center">
              {modes.map((t) => (
                <li key={t} className="flex-1 rounded-2xl border border-line p-3">
                  <p className="text-xs text-ink-600">{t === "audio" ? "Call" : humanize(t)}</p>
                  <p className="font-ui text-sm font-semibold text-ink-900 tabular">{formatMoney(a.isAi ? a.rates[t] * AI_MINUTES : a.rates[t])}</p>
                  <p className="text-[10px] text-ink-600">{a.isAi ? `per ${AI_MINUTES} min` : "per min"}</p>
                </li>
              ))}
            </ul>
          )}
          {a.isAi && (
            <p className="mb-5 rounded-2xl bg-fundo p-4 text-sm text-ink-800">
              {a.displayName} is an AI, not a person, and can make mistakes.
              Your messages, your question and the birth details you share are
              sent to our AI provider, Anthropic, to write the replies.
            </p>
          )}
          <Suspense fallback={<Skeleton className="h-64" />}>
            <Booking a={a} />
          </Suspense>
        </Card>
      </aside>
    </div>
  );
}

export default function AstrologerPage({
  params,
}: PageProps<"/astrologers/[slug]">) {
  return (
    <main>
      <Suspense
        fallback={
          <div className="mx-auto grid grid-cols-1 w-full max-w-6xl gap-8 px-5 py-10 lg:grid-cols-[1fr_380px]">
            <Skeleton className="h-96" />
            <Skeleton className="h-96" />
          </div>
        }
      >
        <Content params={params} />
      </Suspense>
    </main>
  );
}
