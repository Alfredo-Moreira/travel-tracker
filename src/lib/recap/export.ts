import { ArrayBufferTarget, Muxer } from "mp4-muxer";
import { FPS, type RecapEngine } from "./engine";

export type ExportResult = { blob: Blob; method: "webcodecs" | "mediarecorder"; seconds: number; ext: "mp4" | "webm" };

const CODECS = ["avc1.640033", "avc1.4d0033", "avc1.640028", "avc1.42003e", "avc1.42002a"];

async function pickCodec(w: number, h: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === "undefined") return null;
  for (const codec of CODECS) {
    const cfg: VideoEncoderConfig = {
      codec, width: w, height: h, bitrate: 8_000_000, framerate: FPS,
      avc: { format: "avc" }, latencyMode: "quality",
    };
    try {
      const r = await VideoEncoder.isConfigSupported(cfg);
      if (r.supported) return cfg;
    } catch {
      /* try next */
    }
  }
  return null;
}

/**
 * Renders every frame deterministically and encodes an H.264 MP4 on the device (WebCodecs).
 * Falls back to real-time MediaRecorder capture where WebCodecs H.264 isn't available.
 */
export async function exportVideo(engine: RecapEngine, onProgress: (p: number) => void, signal: AbortSignal): Promise<ExportResult> {
  const started = performance.now();
  const cfg = await pickCodec(engine.W, engine.H);
  if (!cfg) return recordRealtime(engine, onProgress, signal, started);

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({ target, video: { codec: "avc", width: engine.W, height: engine.H, frameRate: FPS }, fastStart: "in-memory" });
  let failure: Error | null = null;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (e) => (failure = e as Error),
  });
  encoder.configure(cfg);

  const frames = Math.ceil(engine.duration * FPS);
  for (let i = 0; i < frames; i++) {
    if (signal.aborted) {
      encoder.close();
      throw new DOMException("Export cancelled", "AbortError");
    }
    if (failure) throw failure;
    engine.renderFrame(i / FPS);
    const frame = new VideoFrame(engine.canvas, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) });
    encoder.encode(frame, { keyFrame: i % (FPS * 2) === 0 });
    frame.close();
    while (encoder.encodeQueueSize > 6) await new Promise((r) => setTimeout(r, 4));
    if (i % 3 === 0) {
      onProgress(i / frames);
      await new Promise((r) => setTimeout(r, 0)); // keep the page responsive
    }
  }
  await encoder.flush();
  encoder.close();
  muxer.finalize();
  onProgress(1);
  return {
    blob: new Blob([target.buffer], { type: "video/mp4" }),
    method: "webcodecs",
    seconds: (performance.now() - started) / 1000,
    ext: "mp4",
  };
}

async function recordRealtime(engine: RecapEngine, onProgress: (p: number) => void, signal: AbortSignal, started: number): Promise<ExportResult> {
  const stream = engine.canvas.captureStream(FPS);
  const mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
  const rec = new MediaRecorder(stream, { mimeType: mime || undefined, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start(250);
  const t0 = performance.now();
  await new Promise<void>((resolve, reject) => {
    const tick = () => {
      if (signal.aborted) return reject(new DOMException("Export cancelled", "AbortError"));
      const t = (performance.now() - t0) / 1000;
      engine.renderFrame(Math.min(t, engine.duration));
      onProgress(t / engine.duration);
      if (t >= engine.duration) return resolve();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }).finally(() => rec.state !== "inactive" && rec.stop());
  await done;
  const type = rec.mimeType || mime || "video/webm";
  return {
    blob: new Blob(chunks, { type }),
    method: "mediarecorder",
    seconds: (performance.now() - started) / 1000,
    ext: type.includes("mp4") ? "mp4" : "webm",
  };
}
