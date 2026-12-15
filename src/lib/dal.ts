import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { auth } from "@/auth";
import { store } from "./store";
import type { UserProfile } from "./types";

/** Data access layer: the only place that turns the session cookie into a user. */
export const getCurrentUser = cache(async (): Promise<UserProfile | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return store().getUser(id);
});

export async function requireUser(): Promise<UserProfile> {
  const u = await getCurrentUser();
  if (!u) redirect("/");
  return u;
}

/** Signed-in user who has also picked a home city. */
export async function requireOnboardedUser(): Promise<UserProfile & { home: NonNullable<UserProfile["home"]> }> {
  const u = await requireUser();
  if (!u.home) redirect("/onboarding");
  return u as UserProfile & { home: NonNullable<UserProfile["home"]> };
}

export function currentYear() {
  return new Date().getFullYear();
}

export function parseYear(raw: string): number | null {
  const y = Number(raw);
  return Number.isInteger(y) && y >= 1950 && y <= currentYear() + 1 ? y : null;
}
