"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RoleGate } from "@/components/app/RoleGate";
import { Avatar, Logo, cx } from "@/components/ui";
import { signOut, useDemo } from "@/lib/demo/store";
import { isOpen } from "@/lib/demo/model";

const TABS = [
  { href: "/stay", label: "Home", icon: "M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z" },
  { href: "/stay/concierge", label: "Concierge", icon: "M4 5h16v10H8l-4 4z" },
  { href: "/stay/requests", label: "Requests", icon: "M5 4h14v16H5zM8 9h8M8 13h8M8 17h5" },
  { href: "/stay/hotel", label: "Hotel", icon: "M4 21V8l8-5 8 5v13M9 21v-6h6v6" },
];

export default function StayLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const data = useDemo();
  return (
    <RoleGate roles={["guest"]}>
      {(user) => {
        const active = data ? data.requests.filter((r) => r.guestId === user.id && isOpen(r)).length : 0;
        return (
          <div className="min-h-dvh overflow-x-clip pb-24 md:pb-10">
            <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
              <div className="mx-auto flex h-14 max-w-3xl items-center justify-between px-4">
                <Link href="/stay" className="flex items-baseline gap-2">
                  <span className="font-display text-xl">The Aurelia Grand</span>
                </Link>
                <nav aria-label="Guest" className="hidden gap-1 md:flex">
                  {TABS.map((t) => (
                    <Link key={t.href} href={t.href} aria-current={path === t.href ? "page" : undefined}
                          className={cx("rounded-full px-3 py-1.5 text-sm", path === t.href ? "bg-forest text-white" : "text-ink-2 hover:bg-sand")}>
                      {t.label}{t.href === "/stay/requests" && active > 0 && <span className="ml-1.5 num">({active})</span>}
                    </Link>
                  ))}
                </nav>
                <details className="relative">
                  <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full p-1 hover:bg-sand" aria-label="Account">
                    <Avatar name={user.name} className="h-8 w-8" />
                  </summary>
                  <div className="card absolute right-0 mt-2 w-56 p-2 text-sm">
                    <p className="px-3 py-2"><span className="font-semibold">{user.name}</span><br /><span className="text-muted">Room {user.room}</span></p>
                    <button onClick={() => { signOut(); router.push("/login"); }} className="w-full rounded-lg px-3 py-2 text-left hover:bg-sand">Switch account</button>
                  </div>
                </details>
              </div>
            </header>

            <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>

            <footer className="mx-auto hidden max-w-3xl px-4 pt-6 md:block"><Logo className="text-base opacity-60" /></footer>

            {/* mobile tab bar */}
            <nav aria-label="Guest" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
              <div className="mx-auto grid max-w-md grid-cols-4">
                {TABS.map((t) => {
                  const on = path === t.href;
                  return (
                    <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}
                          className={cx("relative flex flex-col items-center gap-1 py-2.5 text-[0.7rem] font-medium", on ? "text-forest" : "text-muted")}>
                      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={on ? 2.2 : 1.7} strokeLinejoin="round" strokeLinecap="round" aria-hidden><path d={t.icon} /></svg>
                      {t.label}
                      {t.href === "/stay/requests" && active > 0 && (
                        <span className="absolute right-[30%] top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-forest px-1 text-[0.6rem] font-bold text-white num">{active}</span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </nav>
          </div>
        );
      }}
    </RoleGate>
  );
}
