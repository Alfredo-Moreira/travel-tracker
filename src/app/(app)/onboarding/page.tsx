import { HomeForm } from "@/components/home-form";
import { Wordmark } from "@/components/brand";
import { currentYear, requireUser } from "@/lib/dal";

export const metadata = { title: "Set your home" };

export default async function Onboarding() {
  const user = await requireUser();
  return (
    <main className="px-5 safe-top">
      <div className="py-4">
        <Wordmark />
      </div>
      <p className="mt-6 text-xs font-semibold tracking-[0.3em] text-amber">STEP 1 OF 1</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-white">
        Hi {user.name.split(" ")[0]}, where’s home?
      </h1>
      <p className="mt-2 text-mist">Every trip starts and ends here. You can change it any time in your profile.</p>
      <div className="mt-6">
        <HomeForm initial={user.home} next={`/y/${currentYear()}`} cta="Start my year" />
      </div>
    </main>
  );
}
