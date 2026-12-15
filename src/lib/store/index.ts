import "server-only";
import { memoryStore } from "./memory";
import { mongoStore } from "./mongo";
import type { Store } from "./types";

/**
 * MongoDB when MONGODB_URI is set (production / Atlas). Without it, development falls back to an
 * in-memory store so the app runs with zero setup. Production refuses to start without a database.
 */
export function store(): Store {
  if (process.env.MONGODB_URI) return mongoStore;
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_MEMORY_STORE !== "1") {
    throw new Error("MONGODB_URI must be set in production");
  }
  return memoryStore;
}

export type { Store, TripInput, TotalsDelta } from "./types";
