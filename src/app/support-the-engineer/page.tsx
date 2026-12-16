/* eslint-disable @next/next/no-img-element */
import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";
import { Wordmark } from "@/components/brand";
import { CoffeeOptions } from "@/components/coffee-options";
import { ChevronLeft } from "@/components/icons";
import { creator } from "@/lib/creator";

export const metadata = {
  title: "Support the engineer",
  description: `Globetrotted is built by one person, ${creator.name}. Here are the ways to help.`,
};

// Static page (no session): rendered at build time, when public/ is on disk.
const hasPhoto = existsSync(path.join(process.cwd(), "public", creator.photo));

const WAYS = [
  {
    title: "Share your recap",
    body: "Post your globe video on Instagram or TikTok. Every recap someone sees is how a one-person app finds its next traveler.",
  },
  {
    title: "Tell a friend",
    body: "Know someone who travels a lot, or who always forgets where they went? Send them Globetrotted. It takes ten seconds to log a trip.",
  },
  {
    title: "Check out my other work",
    body: "Globetrotted is one of a few things I make in the evenings and on weekends.",
    link: { label: creator.portfolio.label, href: creator.portfolio.url },
  },
];

export default function SupportTheEngineer() {
  const initials = creator.name
    .split(" ")
    .map((w) => w[0])
    .join("");
  return (
    <main className="starfield mx-auto min-h-dvh max-w-md px-5 pb-16 safe-top">
      <header className="flex items-center gap-3 py-4">
        <Link href="/" aria-label="Back" className="grid size-10 place-items-center rounded-full bg-ink text-fog">
          <ChevronLeft />
        </Link>
        <Wordmark />
      </header>

      <section className="mt-4">
        <p className="text-xs font-semibold tracking-[0.3em] text-amber">MADE BY ONE PERSON</p>
        <h1 className="mt-2 font-display text-[2.2rem] leading-[1.05] font-bold text-white">Support the engineer</h1>
        <p className="mt-4 text-[17px] leading-relaxed text-fog">
          Globetrotted is one person, {creator.name}, building in the evenings and on weekends. If your recap made you smile
          at a year well traveled, thank you. That&apos;s already the point.
        </p>
      </section>

      {/* The engineer: who, buy me a coffee, portfolio */}
      <section aria-labelledby="who" className="mt-8 rounded-[var(--radius-card)] border border-line bg-ink p-5">
        <div className="flex items-center gap-4">
          {hasPhoto ? (
            <img
              src={creator.photo}
              alt={creator.name}
              width={88}
              height={88}
              className="size-22 rounded-2xl border border-line object-cover"
            />
          ) : (
            <span
              aria-hidden
              className="grid size-22 place-items-center rounded-2xl bg-gradient-to-br from-[#1a3fa8] to-[#0b1a4a] font-display text-3xl font-bold text-white"
            >
              {initials}
            </span>
          )}
          <div className="min-w-0">
            <h2 id="who" className="font-display text-xl font-bold text-white">
              {creator.name}
            </h2>
            <p className="text-sm text-mist">{creator.role}</p>
            <p className="text-sm text-mist">
              {creator.roots} → {creator.basedIn}
            </p>
          </div>
        </div>
        <p className="mt-4 text-[15px] leading-relaxed text-fog">
          Hi, I&apos;m {creator.firstName}. I grew up in Praia and moved to the United States at 19 to study computer science at
          the University of Wyoming. For more than a decade I&apos;ve worked as an operations engineer, keeping large systems
          running calmly when things go wrong. Globetrotted is what I build after hours.
        </p>

        <div className="mt-6 border-t border-line pt-5">
          <h3 className="font-display text-lg font-bold text-white">☕ Buy me a coffee</h3>
          <p className="mt-1 mb-4 text-[15px] leading-relaxed text-mist">
            Globetrotted is free and has no ads. A coffee helps pay for the hosting, the database that keeps your trips safe and
            the domain, and buys time to keep making the globe better.
          </p>
          <CoffeeOptions />
        </div>

        <a
          href={creator.portfolio.url}
          className="mx-auto mt-5 flex h-10 w-fit items-center rounded-full border border-line px-4 text-sm font-semibold text-fog"
        >
          Visit my portfolio · {creator.portfolio.label}
        </a>
      </section>

      {/* Ways to help */}
      <ol aria-label="Ways to help" className="mt-8 grid gap-3">
        {WAYS.map((w, i) => (
          <li key={w.title} className="relative rounded-[var(--radius-card)] border border-line bg-ink p-5 pl-[4.25rem]">
            <span
              aria-hidden
              className="absolute top-5 left-5 grid size-8 place-items-center rounded-full bg-amber font-display font-bold text-night"
            >
              {i + 1}
            </span>
            <h2 className="font-display text-lg font-bold text-white">{w.title}</h2>
            <p className="mt-1 text-[15px] leading-relaxed text-mist">{w.body}</p>
            {w.link && (
              <a href={w.link.href} className="mt-2 inline-block text-[15px] font-semibold break-all text-cyan underline-offset-4 hover:underline">
                {w.link.label}
              </a>
            )}
          </li>
        ))}
      </ol>

    </main>
  );
}
