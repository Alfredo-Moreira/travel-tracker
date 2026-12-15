import { BottomNav } from "@/components/bottom-nav";
import { requireUser } from "@/lib/dal";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <div className="starfield mx-auto flex min-h-dvh max-w-md flex-col">
      <div className="flex-1 pb-28">{children}</div>
      <BottomNav />
    </div>
  );
}
