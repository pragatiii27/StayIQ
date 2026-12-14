"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ButtonLink, Logo, cx } from "@/components/ui";

/** On the home page the header floats over the 3D hero as a glass pill (ref 01); elsewhere it's a calm sticky bar. */
export function HeaderBar({ nav }: { nav: { href: string; label: string }[] }) {
  const home = usePathname() === "/";
  const [overHero, setOverHero] = useState(home);
  useEffect(() => {
    if (!home) return;
    const check = () => {
      const hero = document.getElementById("hero");
      setOverHero(!!hero && hero.getBoundingClientRect().bottom > 72);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    return () => window.removeEventListener("scroll", check);
  }, [home]);

  const dark = home && overHero;   // off the home page, overHero is simply ignored
  return (
    <header className={cx("z-40 transition-colors duration-300", home ? "fixed inset-x-0 top-0" : "sticky top-0",
      dark ? "bg-transparent" : "border-b border-line/70 bg-paper/85 backdrop-blur-md")}>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5">
        <Link href="/" aria-label="STAYIQ home"><Logo light={dark} /></Link>
        <nav aria-label="Main" className={cx("hidden items-center gap-1 rounded-full p-1 md:flex", dark && "border border-white/15 bg-white/[0.06] backdrop-blur-xl")}>
          {nav.map((n) => (
            <Link key={n.href} href={n.href}
                  className={cx("rounded-full px-3 py-1.5 text-sm transition", dark ? "text-white/80 hover:bg-white/10 hover:text-white" : "text-ink-2 hover:bg-sand hover:text-ink")}>{n.label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className={cx("hidden px-3 text-sm font-medium sm:block", dark ? "text-white/80 hover:text-white" : "text-ink-2 hover:text-ink")}>Sign in</Link>
          <ButtonLink href="/login" size="sm" className={dark ? "!bg-[#e6cf9b] !text-[#0b1a15] hover:!bg-white" : ""}>Try the demo</ButtonLink>
        </div>
      </div>
    </header>
  );
}
