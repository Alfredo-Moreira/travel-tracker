"use client";

import Link from "next/link";
import { useTransition } from "react";
import { deleteTripAction, moveTripAction } from "@/app/actions";
import { formatDistance, MODE_META, samePlace } from "@/lib/geo";
import { tripKm } from "@/lib/stats";
import { tripLegs, type Place, type Trip, type Units } from "@/lib/types";
import { ChevronDown, ChevronUp, HomeIcon, ModeIcon, PencilIcon, TrashIcon } from "./icons";

export function TripCard({
  trip, index, count, units, home, showDate,
}: { trip: Trip; index: number; count: number; units: Units; home: Place | null; showDate: boolean }) {
  const [pending, start] = useTransition();
  const legs = tripLegs(trip);
  const far = legs.reduce((best, l) => (l.to && (!home || !samePlace(l.to, home)) ? l.to : best), legs[0]?.to);
  const title = trip.outbound.at(-1)?.to.name ?? far?.name ?? "Trip";

  return (
    <article className={`rounded-[var(--radius-card)] border border-line bg-ink p-4 ${pending ? "opacity-50" : ""}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-mist">
            TRIP {index + 1}
            {showDate && trip.date ? ` · ${new Date(trip.date + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" })}` : ""}
          </p>
          <h3 className="truncate font-display text-xl font-bold text-white">{title}</h3>
          <p className="text-xs text-mist">
            {formatDistance(tripKm(trip), units)} · {legs.length} {legs.length === 1 ? "leg" : "legs"}
            {trip.returnMode === "none" ? " · one way" : ""}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Link href={`/y/${trip.year}/trips/${trip.id}`} aria-label="Edit trip" className="grid size-9 place-items-center rounded-full bg-ink-2 text-fog">
            <PencilIcon size={16} />
          </Link>
          <button
            aria-label="Delete trip"
            onClick={() => confirm("Delete this trip?") && start(() => deleteTripAction(trip.id))}
            className="grid size-9 place-items-center rounded-full bg-ink-2 text-fog"
          >
            <TrashIcon size={16} />
          </button>
        </div>
      </div>

      <ol className="mt-3 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
        {legs.map((l, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i === 0 && <Stop place={l.from} home={home} />}
            <span style={{ color: MODE_META[l.mode].color }} title={MODE_META[l.mode].label}>
              <ModeIcon mode={l.mode} size={15} />
            </span>
            <Stop place={l.to} home={home} />
          </li>
        ))}
      </ol>

      {count > 1 && (
        <div className="mt-3 flex justify-end gap-1">
          <button disabled={index === 0} onClick={() => start(() => moveTripAction(trip.id, -1))} aria-label="Move earlier" className="grid size-8 place-items-center rounded-full text-mist disabled:opacity-30">
            <ChevronUp size={18} />
          </button>
          <button disabled={index === count - 1} onClick={() => start(() => moveTripAction(trip.id, 1))} aria-label="Move later" className="grid size-8 place-items-center rounded-full text-mist disabled:opacity-30">
            <ChevronDown size={18} />
          </button>
        </div>
      )}
    </article>
  );
}

function Stop({ place, home }: { place: Place; home: Place | null }) {
  if (home && samePlace(place, home))
    return (
      <span className="inline-flex items-center text-cyan" title={place.name}>
        <HomeIcon size={15} />
      </span>
    );
  return <span className="text-fog">{place.name}</span>;
}
