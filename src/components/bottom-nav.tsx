"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FilmIcon, GlobeIcon, UserIcon } from "./icons";

export function BottomNav() {
  const path = usePathname();
  const year = path.match(/^\/y\/(\d{4})/)?.[1] ?? String(new Date().getFullYear());
  const items = [
    { href: `/y/${year}`, label: "Trips", icon: GlobeIcon, active: /^\/y\/\d{4}(\/trips.*)?$/.test(path) },
    { href: `/y/${year}/recap`, label: "Recap", icon: FilmIcon, active: path.endsWith("/recap") },
    { href: "/profile", label: "Profile", icon: UserIcon, active: path.startsWith("/profile") },
  ];
  if (path.startsWith("/onboarding") || path.includes("/trips/")) return null;
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-line bg-night/90 backdrop-blur-xl safe-bottom">
      <ul className="grid grid-cols-3 pt-2">
        {items.map(({ href, label, icon: Icon, active }) => (
          <li key={label}>
            <Link
              href={href}
              className={`flex flex-col items-center gap-1 py-1 text-[11px] font-medium ${active ? "text-amber" : "text-mist"}`}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={22} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
