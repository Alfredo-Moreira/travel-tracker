"use client";

import { useState } from "react";
import { coffeeLinks, creator } from "@/lib/creator";

const BRAND: Record<string, string> = {
  paypal: "#0070e0",
  venmo: "#008cff",
  cashapp: "#00d64f",
  zelle: "#6d1ed4",
};

/** Big "buy me a coffee" buttons: one per service, plus Zelle's handle with a copy button. */
export function CoffeeOptions() {
  const links = coffeeLinks();
  const { zelle, amountUsd } = creator.coffee;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(zelle);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the handle is visible and selectable anyway.
    }
  };

  return (
    <ul className="grid gap-2.5">
      {links.map((l) => (
        <li key={l.key}>
          <a
            href={l.href}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-ink-2 px-4 py-3 active:scale-[0.99]"
          >
            <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: BRAND[l.key] }} />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-white">{l.label}</span>
              <span className="block truncate text-sm text-mist">{l.handle}</span>
            </span>
            <span className="rounded-full bg-amber px-3.5 py-1.5 text-sm font-bold text-night">Send ${amountUsd}</span>
          </a>
        </li>
      ))}
      {zelle && (
        <li className="flex min-h-16 items-center gap-3 rounded-2xl border border-line bg-ink-2 px-4 py-3">
          <span aria-hidden className="size-3 shrink-0 rounded-full" style={{ background: BRAND.zelle }} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-white">Zelle</span>
            <span className="block truncate text-sm text-mist select-all">{zelle}</span>
          </span>
          <button
            type="button"
            onClick={() => void copy()}
            className="rounded-full border border-amber px-3.5 py-1.5 text-sm font-bold text-amber"
          >
            {copied ? "Copied" : "Copy"}
          </button>
          <span className="sr-only" role="status">
            {copied ? "Zelle address copied" : ""}
          </span>
        </li>
      )}
    </ul>
  );
}
