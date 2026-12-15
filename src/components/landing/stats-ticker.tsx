"use client";

import { useEffect, useState } from "react";
import type { Mode } from "@/lib/types";
import { GlobeIcon, ModeIcon, UserIcon, FilmIcon } from "../icons";

export type TickerItem = {
  value: string;
  label: string;
  sub?: string;
  icon: Mode | "globe" | "user" | "film";
  color: string;
};

/** Site-wide totals, one big number at a time. Auto-advances; tap to skip; pauses for reduced motion. */
export function StatsTicker({ items }: { items: TickerItem[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (items.length < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % items.length), 2800);
    return () => clearInterval(id);
  }, [items.length, paused]);

  if (!items.length) return null;
  return (
    <section aria-label="Globetrotted so far" className="rounded-[var(--radius-card)] border border-line bg-ink/80 p-5">
      <p className="text-[11px] font-semibold tracking-[0.25em] text-mist">GLOBETROTTED SO FAR</p>
      <button
        type="button"
        onClick={() => setI((x) => (x + 1) % items.length)}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative mt-3 block h-[88px] w-full overflow-hidden text-left"
        aria-live="polite"
        aria-label="Next stat"
      >
        {items.map((it, k) => (
          <div
            key={it.label}
            aria-hidden={k !== i}
            className="absolute inset-0 flex items-center gap-4 transition-all duration-500 ease-out"
            style={{
              transform: `translateY(${k === i ? 0 : k === (i - 1 + items.length) % items.length ? -100 : 100}%)`,
              opacity: k === i ? 1 : 0,
            }}
          >
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl" style={{ background: `${it.color}22`, color: it.color }}>
              {it.icon === "globe" ? <GlobeIcon size={28} /> : it.icon === "user" ? <UserIcon size={28} /> : it.icon === "film" ? <FilmIcon size={28} /> : <ModeIcon mode={it.icon} size={28} />}
            </span>
            <span className="min-w-0">
              <span className="block font-display text-[2.1rem] leading-none font-bold text-white tabular-nums">{it.value}</span>
              <span className="mt-1 block truncate text-sm text-fog">{it.label}</span>
              {it.sub && <span className="block truncate text-xs text-mist">{it.sub}</span>}
            </span>
          </div>
        ))}
      </button>
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
        {items.map((it, k) => (
          <span key={it.label} className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-amber" : "w-1.5 bg-line"}`} />
        ))}
      </div>
    </section>
  );
}
