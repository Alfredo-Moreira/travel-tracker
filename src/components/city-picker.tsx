"use client";

import { useEffect, useId, useRef, useState } from "react";
import { countryName, placeSubLabel } from "@/lib/geo";
import type { Place } from "@/lib/types";
import { SearchIcon, XIcon } from "./icons";

type Hit = Place & { population: number };

const flag = (cc: string) =>
  cc.length === 2 ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1a5 + c.charCodeAt(0))) : "";

/** Mobile-first city autocomplete over the world cities API. */
export function CityPicker({
  onPick,
  placeholder = "Search a city",
  autoFocus = false,
  exclude,
}: {
  onPick: (p: Place) => void;
  placeholder?: string;
  autoFocus?: boolean;
  exclude?: number[];
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const ctl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const r = await fetch(`/api/cities?q=${encodeURIComponent(q.trim())}`, { signal: ctl.signal });
        const j = (await r.json()) as { results: Hit[] };
        setHits(j.results.filter((h) => !exclude?.includes(h.id)));
        setActive(0);
      } catch {
        /* aborted */
      } finally {
        setLoading(false);
      }
    }, 140);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
  }, [q, exclude]);

  const shown = q.trim().length >= 2 ? hits : [];
  const pick = (h: Hit) => {
    onPick({ id: h.id, name: h.name, country: h.country, admin: h.admin, lat: h.lat, lon: h.lon });
    setQ("");
    setHits([]);
  };

  return (
    <div className="relative">
      <label className="flex h-14 items-center gap-3 rounded-2xl border border-line bg-ink px-4 focus-within:border-amber">
        <SearchIcon className="shrink-0 text-mist" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") setActive((a) => Math.min(a + 1, shown.length - 1));
            else if (e.key === "ArrowUp") setActive((a) => Math.max(a - 1, 0));
            else if (e.key === "Enter" && shown[active]) {
              e.preventDefault();
              pick(shown[active]);
            }
          }}
          placeholder={placeholder}
          autoFocus={autoFocus}
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          role="combobox"
          aria-expanded={shown.length > 0}
          aria-controls={listId}
          aria-label={placeholder}
          className="h-full w-full bg-transparent text-[16px] text-white placeholder:text-mist focus:outline-none"
        />
        {loading && <span className="size-4 animate-spin rounded-full border-2 border-mist border-t-transparent" />}
        {q && !loading && (
          <button type="button" aria-label="Clear" onClick={() => (setQ(""), inputRef.current?.focus())} className="text-mist">
            <XIcon size={18} />
          </button>
        )}
      </label>
      {shown.length > 0 && (
        <ul id={listId} role="listbox" className="absolute inset-x-0 top-16 z-40 overflow-hidden rounded-2xl border border-line bg-ink-2 shadow-2xl">
          {shown.map((h, i) => (
            <li key={h.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(h)}
                className={`flex w-full items-center gap-3 px-4 py-3 text-left ${i === active ? "bg-ink-3" : ""}`}
              >
                <span className="text-xl" aria-hidden>
                  {flag(h.country)}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-white">{h.name}</span>
                  <span className="block truncate text-xs text-mist">
                    {placeSubLabel(h) || countryName(h.country)}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && !loading && shown.length === 0 && (
        <p className="mt-2 px-1 text-xs text-mist">No cities match “{q}”. Try “city, country”.</p>
      )}
    </div>
  );
}

export { flag };
