"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { saveTripAction } from "@/app/actions";
import { distanceKm, formatDistance, legKm, MODE_META, placeLabel, placeSubLabel, samePlace, suggestMode } from "@/lib/geo";
import { MODES, type Leg, type Mode, type Place, type ReturnMode, type Trip, type Units } from "@/lib/types";
import { CityPicker, flag } from "./city-picker";
import { CalendarIcon, ChevronLeft, HomeIcon, ModeIcon, ReturnIcon, XIcon } from "./icons";

const mirror = (legs: Leg[]): Leg[] => [...legs].reverse().map((l) => ({ mode: l.mode, from: l.to, to: l.from }));

export function TripBuilder({
  year, home, units, trip, timelineOn,
}: { year: number; home: Place; units: Units; trip?: Trip; timelineOn: boolean }) {
  const start = trip?.outbound[0]?.from ?? home;
  const [outbound, setOutbound] = useState<Leg[]>(trip?.outbound ?? []);
  const [returnMode, setReturnMode] = useState<ReturnMode | null>(trip ? trip.returnMode : null);
  const [inboundDiff, setInboundDiff] = useState<Leg[]>(trip?.returnMode === "different" ? trip.inbound : []);
  const [pendingPlace, setPendingPlace] = useState<Place | null>(null);
  const [date, setDate] = useState<string>(trip?.date ?? "");
  const [showDate, setShowDate] = useState(Boolean(trip?.date) || timelineOn);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const inbound = useMemo(
    () => (returnMode === "same" ? mirror(outbound) : returnMode === "different" ? inboundDiff : []),
    [returnMode, outbound, inboundDiff],
  );
  const backHome = inboundDiff.length > 0 && samePlace(inboundDiff[inboundDiff.length - 1].to, start);
  const composingOut = returnMode === null;
  const composingBack = returnMode === "different" && !backHome;
  const current: Place =
    composingBack ? (inboundDiff.at(-1)?.to ?? outbound.at(-1)?.to ?? start) : (outbound.at(-1)?.to ?? start);

  const canSave = outbound.length > 0 && returnMode !== null && (returnMode !== "different" || backHome);
  const totalKm = useMemo(() => [...outbound, ...inbound].reduce((s, l) => s + legKm(l), 0), [outbound, inbound]);

  const addLeg = (mode: Mode, to: Place) => {
    const leg = { mode, from: current, to };
    if (composingBack) setInboundDiff((x) => [...x, leg]);
    else setOutbound((x) => [...x, leg]);
    setPendingPlace(null);
  };

  const removeLast = (which: "out" | "back") => {
    if (which === "out") {
      setOutbound((x) => x.slice(0, -1));
      setReturnMode(null);
      setInboundDiff([]);
    } else setInboundDiff((x) => x.slice(0, -1));
  };

  const save = () =>
    startSave(async () => {
      setError(null);
      try {
        await saveTripAction(
          { year, date: showDate && date ? date : null, outbound, inbound, returnMode: returnMode ?? "none" },
          trip?.id,
        );
      } catch (e) {
        if ((e as { digest?: string })?.digest?.startsWith("NEXT_REDIRECT")) throw e;
        setError("Couldn’t save this trip. Check your connection and try again.");
      }
    });

  return (
    <main className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-night/90 px-4 py-3 backdrop-blur-xl safe-top">
        <Link href={`/y/${year}`} aria-label="Back" className="grid size-10 place-items-center rounded-full bg-ink text-fog">
          <ChevronLeft />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold tracking-[0.25em] text-amber">{year}</p>
          <h1 className="font-display text-xl font-bold text-white">{trip ? "Edit trip" : "New trip"}</h1>
        </div>
        {outbound.length > 0 && <span className="text-sm text-mist">{formatDistance(totalKm, units)}</span>}
      </header>

      <div className="flex-1 space-y-5 px-5 pt-5 pb-40">
        {/* Route so far */}
        <ol aria-label="Route" className="relative">
          <RouteStop place={start} home={home} first />
          {outbound.map((l, i) => (
            <RouteLeg key={`o${i}`} leg={l} units={units} home={home} onRemove={i === outbound.length - 1 ? () => removeLast("out") : undefined} />
          ))}
          {inbound.map((l, i) => (
            <RouteLeg
              key={`i${i}`}
              leg={l}
              units={units}
              home={home}
              returning
              onRemove={returnMode === "different" && i === inbound.length - 1 ? () => removeLast("back") : undefined}
            />
          ))}
        </ol>

        {/* Composer: next stop → how you got there */}
        {(composingOut || composingBack) && (
          <section className="space-y-3 rounded-[var(--radius-card)] border border-line bg-ink p-4">
            <h2 className="font-semibold text-white">
              {composingBack ? "Next stop on the way back" : outbound.length ? "Next stop" : "Where did you go first?"}
            </h2>
            {!pendingPlace ? (
              <CityPicker onPick={setPendingPlace} placeholder="Search a city" autoFocus={outbound.length === 0} exclude={[current.id]} />
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-2xl bg-ink-2 px-4 py-3">
                  <span className="truncate font-medium text-white">
                    {flag(pendingPlace.country)} {placeLabel(pendingPlace)}
                  </span>
                  <button aria-label="Change city" onClick={() => setPendingPlace(null)} className="text-mist">
                    <XIcon size={18} />
                  </button>
                </div>
                <p className="text-sm text-mist">How did you get there from {current.name}?</p>
                <ModePicker
                  suggested={suggestMode(distanceKm(current, pendingPlace))}
                  onPick={(m) => addLeg(m, pendingPlace)}
                />
              </div>
            )}
            {composingBack && !pendingPlace && (
              <div className="border-t border-line pt-3">
                <p className="mb-2 text-sm text-mist">Or head straight home to {start.name} by…</p>
                <ModePicker suggested={suggestMode(distanceKm(current, start))} onPick={(m) => addLeg(m, start)} />
              </div>
            )}
          </section>
        )}

        {/* Return home */}
        {outbound.length > 0 && !pendingPlace && (
          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-fog">Getting home</h2>
            <div className="grid grid-cols-3 gap-2">
              <ReturnChoice active={returnMode === "same"} onClick={() => setReturnMode("same")} title="Same way back" icon={<ReturnIcon />} />
              <ReturnChoice
                active={returnMode === "different"}
                onClick={() => setReturnMode("different")}
                title="Different way"
                icon={<HomeIcon />}
              />
              <ReturnChoice active={returnMode === "none"} onClick={() => setReturnMode("none")} title="Not yet / one way" icon={<span className="text-lg leading-none">→</span>} />
            </div>
            {returnMode !== null && returnMode !== "different" && (
              <button onClick={() => setReturnMode(null)} className="text-xs text-mist underline underline-offset-4">
                Add more stops first
              </button>
            )}
          </section>
        )}

        {/* Optional date */}
        <section>
          {!showDate ? (
            <button onClick={() => setShowDate(true)} className="flex items-center gap-2 text-sm text-mist">
              <CalendarIcon size={16} /> Add a date (optional)
            </button>
          ) : (
            <label className="block space-y-2">
              <span className="text-sm font-semibold text-fog">Date (optional)</span>
              <input
                type="date"
                value={date}
                min={`${year}-01-01`}
                max={`${year}-12-31`}
                onChange={(e) => setDate(e.target.value)}
                className="h-12 w-full rounded-2xl border border-line bg-ink px-4 text-white"
              />
              <span className="block text-xs text-mist">
                {timelineOn ? "Timeline is on — this date shows in your video." : "Dates only show in your video when you turn on the timeline."}
              </span>
            </label>
          )}
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-line bg-night/95 px-5 pt-3 backdrop-blur-xl safe-bottom">
        {error && <p className="mb-2 text-center text-sm text-coral">{error}</p>}
        <button
          disabled={!canSave || saving}
          onClick={save}
          className="h-14 w-full rounded-2xl bg-amber font-semibold text-night disabled:bg-ink-3 disabled:text-mist"
        >
          {saving ? "Saving…" : canSave ? "Save trip" : outbound.length === 0 ? "Add a stop to start" : returnMode === "different" ? "Finish the way home" : "Choose how you got home"}
        </button>
      </div>
    </main>
  );
}

function ModePicker({ onPick, suggested }: { onPick: (m: Mode) => void; suggested: Mode }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {MODES.map((m) => (
        <button
          key={m}
          onClick={() => onPick(m)}
          className={`flex flex-col items-center gap-1 rounded-2xl border py-3 text-xs font-medium ${m === suggested ? "border-amber/60 bg-amber/10 text-white" : "border-line bg-ink-2 text-fog"}`}
        >
          <span style={{ color: MODE_META[m].color }}>
            <ModeIcon mode={m} size={24} />
          </span>
          {MODE_META[m].label}
        </button>
      ))}
    </div>
  );
}

function ReturnChoice({ active, onClick, title, icon }: { active: boolean; onClick: () => void; title: string; icon: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border px-2 text-center text-xs font-medium ${active ? "border-cyan bg-cyan/10 text-white" : "border-line bg-ink text-fog"}`}
    >
      <span className={active ? "text-cyan" : "text-mist"}>{icon}</span>
      {title}
    </button>
  );
}

function RouteStop({ place, home, first }: { place: Place; home: Place; first?: boolean }) {
  const isHome = samePlace(place, home);
  return (
    <li className="flex items-center gap-3">
      <span className={`z-10 grid size-9 shrink-0 place-items-center rounded-full ${isHome ? "bg-cyan/20 text-cyan" : "bg-coral/20 text-coral"}`}>
        {isHome ? <HomeIcon size={18} /> : <span className="size-2.5 rounded-full bg-coral" />}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold text-white">{place.name}</span>
        <span className="block text-xs text-mist">{isHome ? (first ? "Home · start" : "Home") : placeSubLabel(place)}</span>
      </span>
    </li>
  );
}

function RouteLeg({ leg, units, home, returning, onRemove }: { leg: Leg; units: Units; home: Place; returning?: boolean; onRemove?: () => void }) {
  const meta = MODE_META[leg.mode];
  return (
    <>
      <li className="flex items-center gap-3 py-1.5 pl-[17px]">
        <span className="h-9 w-0.5 rounded" style={{ background: meta.color, opacity: returning ? 0.5 : 1 }} />
        <span className="flex items-center gap-2 text-xs text-mist">
          <span style={{ color: meta.color }}>
            <ModeIcon mode={leg.mode} size={16} />
          </span>
          {meta.verb} · {formatDistance(legKm(leg), units)}
          {returning && <span className="rounded-full bg-ink-2 px-2 py-0.5">return</span>}
        </span>
        {onRemove && (
          <button onClick={onRemove} aria-label="Remove this stop" className="ml-auto grid size-8 place-items-center rounded-full text-mist">
            <XIcon size={16} />
          </button>
        )}
      </li>
      <RouteStop place={leg.to} home={home} />
    </>
  );
}
