"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { inter, poppins } from "@/app/fonts";
import { randomCarColor } from "@/lib/types";

/**
 * Plays one of the sample trips on the real recap engine (at half resolution), then another, forever.
 * Shows the poster until the globe is ready; stays on the poster for reduced-motion users or if WebGL fails.
 * Pauses when scrolled off screen or the tab is hidden.
 */
export function HeroGlobe() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let disposed = false;
    let raf = 0;
    let visible = true;
    let cleanup = () => {};

    (async () => {
      const [{ RecapEngine }, { buildPlan }, { pickDemo }] = await Promise.all([
        import("@/lib/recap/engine"),
        import("@/lib/recap/plan"),
        import("@/lib/recap/demo-trips"),
      ]);
      if (disposed) return;
      let demo = pickDemo();
      const planFor = (d: typeof demo) =>
        buildPlan({ year: new Date().getFullYear(), trips: d.trips, home: d.home, showTimeline: false });
      const engine = new RecapEngine(planFor(demo), {
        format: "portrait",
        units: "mi",
        vehicleStyle: "realistic",
        carColor: randomCarColor(),
        scale: 0.5,
        textureUrl: "/earth/earth-4k.jpg",
        fonts: { display: poppins.style.fontFamily, body: inter.style.fontFamily },
      });
      try {
        await engine.load();
      } catch {
        engine.dispose();
        return; // keep the poster
      }
      if (disposed) return engine.dispose();
      engine.canvas.className = "absolute inset-0 h-full w-full object-cover";
      hostRef.current?.appendChild(engine.canvas);
      setCaption(demo.caption);
      setReady(true);

      let t = 0;
      let last = performance.now();
      const tick = (now: number) => {
        const dt = Math.min(0.1, (now - last) / 1000);
        last = now;
        if (visible) {
          t += dt;
          if (t > engine.duration) {
            demo = pickDemo(demo.id);
            engine.setPlan(planFor(demo));
            engine.setCarColor(randomCarColor());
            setCaption(demo.caption);
            t = 0;
          }
          engine.renderFrame(t);
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);

      const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting && !document.hidden));
      if (hostRef.current) io.observe(hostRef.current);
      const onVis = () => (visible = !document.hidden);
      document.addEventListener("visibilitychange", onVis);
      cleanup = () => {
        io.disconnect();
        document.removeEventListener("visibilitychange", onVis);
        engine.canvas.remove();
        engine.dispose();
      };
    })();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      cleanup();
    };
  }, []);

  return (
    <figure className="mx-auto w-[min(78vw,300px)]">
      <div className="relative aspect-[9/16] overflow-hidden rounded-[2rem] border border-line bg-black shadow-[0_30px_80px_-20px_rgba(59,123,255,.45)]">
        <img
          src="/brand/hero.jpg"
          alt="A plane flying over Greenland on a satellite globe"
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${ready ? "opacity-0" : "opacity-100"}`}
        />
        <div ref={hostRef} className={`absolute inset-0 transition-opacity duration-700 ${ready ? "opacity-100" : "opacity-0"}`} />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-gradient-to-b from-black/40 to-transparent" />
      </div>
      <figcaption className="mt-3 min-h-5 text-center text-xs text-mist" aria-live="polite">
        {caption ? <>Sample trip · {caption}</> : "A sample recap"}
      </figcaption>
    </figure>
  );
}
