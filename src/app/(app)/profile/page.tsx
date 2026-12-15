/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { signOutAction } from "@/app/actions";
import { ChevronRight } from "@/components/icons";
import { HomeForm } from "@/components/home-form";
import { UnitsToggle } from "@/components/units-toggle";
import { requireUser } from "@/lib/dal";

export const metadata = { title: "Profile" };

export default async function Profile() {
  const user = await requireUser();
  return (
    <main className="space-y-8 px-5 pt-6 safe-top">
      <header className="flex items-center gap-4">
        {user.image ? (
          <img src={user.image} alt="" className="size-14 rounded-full border border-line" referrerPolicy="no-referrer" />
        ) : (
          <span className="grid size-14 place-items-center rounded-full bg-ink-3 font-display text-xl text-white">
            {user.name[0]}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-bold text-white">{user.name}</h1>
          <p className="truncate text-sm text-mist">{user.email}</p>
        </div>
      </header>

      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-fog">Home city</h2>
        <HomeForm initial={user.home} />
      </section>

      <section>
        <h2 className="mb-3 text-sm font-semibold tracking-wide text-fog">Distance units</h2>
        <UnitsToggle units={user.units} />
        <p className="mt-2 text-xs text-mist">Used on your trips and in your recap videos.</p>
      </section>

      <Link
        href="/support-the-engineer"
        className="flex items-center justify-between rounded-2xl border border-amber/40 bg-amber/10 px-4 py-4"
      >
        <span>
          <span className="block font-semibold text-white">Support the engineer</span>
          <span className="block text-xs text-mist">Globetrotted is made by one person</span>
        </span>
        <ChevronRight className="text-amber" />
      </Link>

      <form action={signOutAction}>
        <button className="h-12 w-full rounded-2xl border border-line text-fog">Sign out</button>
      </form>
    </main>
  );
}
