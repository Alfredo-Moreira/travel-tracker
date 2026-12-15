import { NextResponse, type NextRequest } from "next/server";
import { searchCities } from "@/lib/cities";
import { count, instrumented, observe } from "@/lib/telemetry";

export const GET = instrumented("/api/cities", async (req: NextRequest) => {
  const q = (req.nextUrl.searchParams.get("q") ?? "").slice(0, 80);
  if (q.trim().length < 2) return NextResponse.json({ results: [] });
  const t0 = performance.now();
  const results = searchCities(q, 8);
  observe("citySearchMs", performance.now() - t0);
  count("citySearches", 1, { has_results: String(results.length > 0) });
  return NextResponse.json(
    { results },
    { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
  );
});
