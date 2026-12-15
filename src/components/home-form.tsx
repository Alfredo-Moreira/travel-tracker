"use client";

import { useState, useTransition } from "react";
import { setHomeAction } from "@/app/actions";
import { placeLabel } from "@/lib/geo";
import type { Place } from "@/lib/types";
import { CityPicker, flag } from "./city-picker";
import { HomeIcon } from "./icons";

export function HomeForm({ initial, next, cta = "Save home" }: { initial: Place | null; next?: string; cta?: string }) {
  const [home, setHome] = useState<Place | null>(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);
  const dirty = home && home.id !== initial?.id;

  return (
    <div className="space-y-4">
      {home && (
        <div className="flex items-center gap-3 rounded-2xl border border-cyan/40 bg-cyan/10 p-4">
          <span className="grid size-10 place-items-center rounded-full bg-cyan/20 text-cyan">
            <HomeIcon />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-mist">Home</p>
            <p className="truncate font-semibold text-white">
              {flag(home.country)} {placeLabel(home)}
            </p>
          </div>
        </div>
      )}
      <CityPicker onPick={(p) => (setHome(p), setSaved(false))} placeholder={home ? "Change home city" : "Where do you live?"} autoFocus={!home} />
      {(dirty || next) && (
        <button
          disabled={!home || pending}
          onClick={() =>
            start(async () => {
              if (!home) return;
              await setHomeAction(home, next);
              setSaved(true);
            })
          }
          className="h-14 w-full rounded-2xl bg-amber font-semibold text-night disabled:opacity-40"
        >
          {pending ? "Saving…" : cta}
        </button>
      )}
      {saved && !next && <p className="text-center text-sm text-mint">Home saved</p>}
    </div>
  );
}
