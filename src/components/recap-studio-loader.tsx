"use client";

import dynamic from "next/dynamic";

/** three.js + WebCodecs only exist in the browser: load the studio client-side, in its own chunk. */
export const RecapStudioLoader = dynamic(() => import("./recap-studio").then((m) => m.RecapStudio), {
  ssr: false,
  loading: () => (
    <div className="mx-auto aspect-[9/16] w-full max-w-[340px] animate-pulse rounded-[1.5rem] border border-line bg-ink" />
  ),
});
