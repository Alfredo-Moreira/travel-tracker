"use client";

import { useOptimistic, useTransition } from "react";
import { setUnitsAction } from "@/app/actions";
import type { Units } from "@/lib/types";

export function UnitsToggle({ units }: { units: Units }) {
  const [opt, setOpt] = useOptimistic(units);
  const [, start] = useTransition();
  return (
    <div role="radiogroup" aria-label="Distance units" className="grid grid-cols-2 gap-1 rounded-2xl bg-ink p-1">
      {(["mi", "km"] as const).map((u) => (
        <button
          key={u}
          role="radio"
          aria-checked={opt === u}
          onClick={() =>
            start(async () => {
              setOpt(u);
              await setUnitsAction(u);
            })
          }
          className={`h-11 rounded-xl text-sm font-semibold ${opt === u ? "bg-ink-3 text-white" : "text-mist"}`}
        >
          {u === "mi" ? "Miles" : "Kilometers"}
        </button>
      ))}
    </div>
  );
}
