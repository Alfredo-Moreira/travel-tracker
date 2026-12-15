import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/dal";
import { store } from "@/lib/store";
import { count, instrumented, observe } from "@/lib/telemetry";

/** Browser-side events (the video is rendered on the device, so its metrics are reported from there). */
const Event = z.discriminatedUnion("event", [
  z.object({ event: z.literal("recap_preview"), format: z.enum(["portrait", "landscape"]) }),
  z.object({
    event: z.literal("recap_export"),
    status: z.enum(["success", "failed", "cancelled"]),
    format: z.enum(["portrait", "landscape"]),
    method: z.enum(["webcodecs", "mediarecorder"]),
    vehicleStyle: z.enum(["realistic", "minimal", "classic"]).optional(),
    encodeSeconds: z.number().min(0).max(3600).optional(),
    videoSeconds: z.number().min(0).max(3600).optional(),
    legs: z.number().int().min(0).max(1000).optional(),
  }),
  z.object({ event: z.literal("client_error"), area: z.enum(["recap", "builder", "search", "other"]) }),
]);

export const POST = instrumented("/api/telemetry", async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const parsed = Event.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });
  const e = parsed.data;
  switch (e.event) {
    case "recap_preview":
      count("recapPreviews", 1, { format: e.format });
      break;
    case "recap_export":
      count("recapExports", 1, { format: e.format, status: e.status, method: e.method, vehicle_style: e.vehicleStyle ?? "unknown" });
      if (e.status === "success") {
        if (e.encodeSeconds != null) observe("recapExportSeconds", e.encodeSeconds, { format: e.format, method: e.method });
        if (e.videoSeconds != null) observe("recapVideoSeconds", e.videoSeconds, { format: e.format });
        await store().bumpTotals({ videos: 1 });
      }
      break;
    case "client_error":
      count("clientErrors", 1, { area: e.area });
      break;
  }
  return NextResponse.json({ ok: true });
});
