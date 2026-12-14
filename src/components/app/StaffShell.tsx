"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { RoleGate } from "@/components/app/RoleGate";
import { Avatar, Logo, cx } from "@/components/ui";
import { DEPARTMENT_LABEL, type Person } from "@/lib/demo/people";
import { signOut } from "@/lib/demo/store";

const isManager = (p: Person) => p.role === "hotel_manager" || p.role === "hotel_admin" || p.role === "super_admin";

export function StaffShell({ children, managerOnly }: { children: ReactNode; managerOnly?: boolean }) {
  const path = usePathname();
  const router = useRouter();
  const roles = managerOnly ? (["hotel_manager", "hotel_admin", "super_admin"] as const) : (["staff", "department_head", "hotel_manager", "hotel_admin", "super_admin"] as const);

  return (
    <RoleGate roles={[...roles]}>
      {(user) => {
        const links = [
          ...(isManager(user) ? [{ href: "/manage", label: "Overview" }] : []),
          { href: "/ops", label: isManager(user) ? "Live queue" : "My queue" },
          { href: "/ops/map", label: "Floor map" },
        ];
        return (
          <div className="min-h-dvh">
            <header className="sticky top-0 z-30 border-b border-line bg-surface">
              <div className="mx-auto flex h-14 max-w-7xl items-center gap-6 px-4">
                <Link href={isManager(user) ? "/manage" : "/ops"} className="flex items-center gap-3">
                  <Logo className="text-xl" />
                  <span className="hidden text-sm text-muted sm:inline">The Aurelia Grand</span>
                </Link>
                <nav aria-label="Staff" className="flex gap-1">
                  {links.map((l) => (
                    <Link key={l.href} href={l.href} aria-current={path === l.href ? "page" : undefined}
                          className={cx("rounded-full px-3 py-1.5 text-sm", path === l.href ? "bg-forest text-white" : "text-ink-2 hover:bg-sand")}>{l.label}</Link>
                  ))}
                </nav>
                <details className="relative ml-auto">
                  <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-full py-1 pl-1 pr-3 hover:bg-sand" aria-label="Account">
                    <Avatar name={user.name} className="h-8 w-8" />
                    <span className="hidden text-left text-xs leading-tight md:block">
                      <span className="block font-semibold text-ink">{user.name}</span>
                      <span className="text-muted">{user.department ? DEPARTMENT_LABEL[user.department] : user.title}</span>
                    </span>
                  </summary>
                  <div className="card absolute right-0 mt-2 w-52 p-2 text-sm">
                    <button onClick={() => { signOut(); router.push("/login"); }} className="w-full rounded-lg px-3 py-2 text-left hover:bg-sand">Switch account</button>
                  </div>
                </details>
              </div>
            </header>
            <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
          </div>
        );
      }}
    </RoleGate>
  );
}

export { isManager };
