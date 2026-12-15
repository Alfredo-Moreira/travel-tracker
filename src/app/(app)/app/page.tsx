import { redirect } from "next/navigation";
import { currentYear, requireOnboardedUser } from "@/lib/dal";

export default async function AppHome() {
  await requireOnboardedUser();
  redirect(`/y/${currentYear()}`);
}
