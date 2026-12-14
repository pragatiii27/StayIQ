"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AURELIA, type AmenityKind } from "@/lib/demo/aurelia";
import type { Selection } from "@/components/three/explorer/layout";
import { KIND_COLOR } from "@/components/three/explorer/layout";
import { useCapabilities } from "@/lib/useCapabilities";
import { cx } from "@/components/ui";

const HotelScene = dynamic(() => import("@/components/three/HotelScene"), { ssr: false });

type Dest = {
  id: string; title: string; where: string; blurb: string; hours?: string;
  kind: AmenityKind | "room" | "all"; selection: Selection; level: number | null;
  action?: { label: string; href: string };
};

const ICON: Record<string, string> = {
  all: "M4 21V8l8-5 8 5v13M9 21v-6h6v6",
  room: "M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 14h18M7 10V7h4v3",
  lobby: "M4 20h16M6 20V9l6-5 6 5v11M10 20v-5h4v5",
  restaurant: "M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 0-3 2-3 5s1 4 3 4v9",
  bar: "M6 4h12l-6 8zM12 12v7M8 20h8",
  spa: "M12 21c-4-2-7-5-7-9 3 0 5 1 7 4 2-3 4-4 7-4 0 4-3 7-7 9zM12 16c-1-3-1-7 0-11 1 4 1 8 0 11z",
  fitness: "M3 12h18M6 8v8M18 8v8M3 10v4M21 10v4",
  pool: "M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M3 13c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0M8 11V5a2 2 0 0 1 4 0M14 11V5a2 2 0 0 1 4 0",
  conference: "M4 5h16v10H4zM9 19h6M12 15v4",
  concierge: "M4 18h16M6 18a6 6 0 0 1 12 0M12 9V7",
  reception: "M4 18h16M6 18a6 6 0 0 1 12 0M12 9V7",
  service: "M4 4h16v16H4z",
};

function buildDestinations(room: string): Dest[] {
  const f = (lvl: number) => AURELIA.floors.find((x) => x.level === lvl)!;
  const a = (lvl: number, slug: string) => f(lvl).amenities.find((x) => x.slug === slug)!;
  const amen = (lvl: number, slug: string, action?: Dest["action"]): Dest => {
    const x = a(lvl, slug);
    return { id: slug, title: x.name, where: f(lvl).name, blurb: x.description, hours: x.hours, kind: x.kind,
             selection: { kind: "amenity", level: lvl, id: slug }, level: lvl, action };
  };
  const ask = (q: string) => `/stay/concierge?ask=${encodeURIComponent(q)}`;
  return [
    { id: "all", title: "The Aurelia Grand", where: "Eight floors above the harbour", blurb: "Drag to look around, or pick a place below.", kind: "all", selection: null, level: null },
    { id: "room", title: `Your room · ${room}`, where: f(Number(room[0])).name, blurb: "Deluxe King on the harbour side. Lifts are in the centre of the corridor.", kind: "room",
      selection: { kind: "room", level: Number(room[0]), id: room }, level: Number(room[0]), action: { label: "Request something", href: "/stay" } },
    amen(0, "lobby", { label: "Ask the concierge", href: ask("What's happening in the lobby tonight?") }),
    amen(1, "saffron-room", { label: "Book a table", href: ask("I'd like to book a table at The Saffron Room") }),
    amen(1, "meridian-bar", { label: "Ask about the bar", href: ask("Tell me about the Meridian Bar") }),
    amen(2, "solenne-spa", { label: "Book a treatment", href: ask("I'd like to book a spa treatment") }),
    amen(2, "fitness"),
    amen(7, "sky-pool", { label: "Pool towels to my room?", href: ask("Can I get pool towels?") }),
  ];
}

/** Guest Explore — refs 02 (destination type, circle selectors, floating card) + 03 (camera travels between spaces). */
export function GuestExplore({ room }: { room: string }) {
  const caps = useCapabilities();
  const dests = useMemo(() => buildDestinations(room), [room]);
  const [i, setI] = useState(0);
  const d = dests[i];
  const next = dests[(i + 1) % dests.length];
  const show3d = caps.ready && caps.webgl;

  // ←/→ to travel
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") setI((x) => (x + 1) % dests.length);
      if (e.key === "ArrowLeft") setI((x) => (x - 1 + dests.length) % dests.length);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [dests.length]);

  const onSceneSelect = (s: Selection) => {
    if (!s) return setI(0);
    const idx = dests.findIndex((x) => x.selection && x.selection.kind === s.kind && x.selection.id === s.id);
    if (idx >= 0) setI(idx);
  };

  return (
    <section className="relative -mx-4 -mt-6 h-[calc(100dvh-3.5rem-4.5rem)] min-h-[520px] overflow-hidden bg-[#151827] text-white md:mx-[calc(50%-50vw)] md:h-[calc(100dvh-3.5rem)]">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#0d1024_0%,#2a2550_70%,#3a2c45_100%)]" />
      {show3d && (
        <div className="absolute inset-0">
          <HotelScene mode="guest" mood="dusk" activeLevel={d.level} selection={d.selection} onSelect={onSceneSelect}
                      guestRoom={room} lowPower={caps.lowPower} autoRotate={i === 0 && !caps.reducedMotion} intro={!caps.reducedMotion} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-gradient-to-b from-[#151827]/85 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#151827]/95 to-transparent" />

      {/* destination type (ref 02) */}
      <div className="pointer-events-none absolute left-5 top-6 right-5 sm:left-10 sm:top-10">
        <p key={`k-${d.id}`} className="fade-up text-[0.7rem] font-semibold tracking-[0.25em] text-[#d9c39a] uppercase">{d.where}</p>
        <h1 key={`t-${d.id}`} className="font-display fade-up mt-2 max-w-3xl text-[clamp(2.4rem,7vw,5.5rem)] leading-[0.95]">{d.title}</h1>
      </div>

      {/* floating card */}
      {d.id !== "all" && (
        <div key={`c-${d.id}`} className="fade-up absolute bottom-32 left-5 right-5 flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-[#151827]/75 p-3 backdrop-blur-md sm:block sm:left-auto sm:right-10 sm:top-1/2 sm:bottom-auto sm:w-80 sm:-translate-y-1/2 sm:p-5">
          <p className="hidden text-sm leading-relaxed text-white/80 sm:block">{d.blurb}</p>
          {d.hours && (
            <p className="flex min-w-0 items-center gap-2 text-xs sm:mt-3 sm:text-sm"><span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#8fd1a8]" /><span className="truncate num">{d.hours.split(" · ")[0]}{d.hours.includes(" · ") ? " …" : ""}</span></p>
          )}
          {d.action && (
            <Link href={d.action.href} className="inline-flex h-9 shrink-0 items-center rounded-full bg-[#e6cf9b] px-4 text-xs font-semibold text-[#151827] hover:bg-white sm:mt-4 sm:h-10 sm:text-sm">{d.action.label}</Link>
          )}
        </div>
      )}
      {d.id === "all" && <p className="pointer-events-none absolute left-5 top-[calc(1.5rem+clamp(2.4rem,7vw,5.5rem)+3rem)] max-w-xs text-sm text-white/70 sm:left-10">{d.blurb}</p>}

      {/* circle selectors (ref 02) + next (ref 03) */}
      <div className="absolute inset-x-0 bottom-5">
        <div className="mx-auto flex max-w-5xl items-end justify-between gap-4 px-5">
          <nav aria-label="Places" className="-mb-1 flex gap-3 overflow-x-auto pb-1 pt-3 [scrollbar-width:none]">
            {dests.map((x, k) => {
              const on = k === i;
              const tint = x.kind === "room" ? "#c9a46a" : x.kind === "all" ? "#8f86c9" : KIND_COLOR[x.kind as AmenityKind];
              return (
                <button key={x.id} onClick={() => setI(k)} aria-pressed={on} aria-label={x.title}
                        className="group flex w-16 shrink-0 flex-col items-center gap-1.5">
                  <span className={cx("grid place-items-center rounded-full border transition-all duration-300", on ? "h-14 w-14 border-[#e6cf9b] ring-4 ring-[#e6cf9b]/25" : "h-11 w-11 border-white/25 group-hover:border-white/60")}
                        style={{ background: `radial-gradient(circle at 35% 30%, ${tint}, #151827 120%)` }}>
                    <svg viewBox="0 0 24 24" className={on ? "h-6 w-6" : "h-5 w-5"} fill="none" stroke="white" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={ICON[x.kind] ?? ICON.all} /></svg>
                  </span>
                  <span className={cx("max-w-full truncate text-[0.65rem]", on ? "text-white" : "text-white/55")}>{x.kind === "room" ? "Your room" : x.kind === "all" ? "Overview" : x.title.replace("The ", "")}</span>
                </button>
              );
            })}
          </nav>
          <button onClick={() => setI((i + 1) % dests.length)} className="mb-6 hidden shrink-0 items-center gap-3 rounded-full border border-white/20 bg-white/5 py-2 pl-4 pr-2 text-sm backdrop-blur hover:bg-white/10 md:flex">
            <span className="text-white/60">Next</span><span className="font-medium">{next.kind === "all" ? "Overview" : next.title}</span>
            <span className="grid h-7 w-7 place-items-center rounded-full bg-[#e6cf9b] text-[#151827]" aria-hidden>→</span>
          </button>
        </div>
      </div>

      {!show3d && caps.ready && (
        <p className="absolute inset-x-5 top-1/2 text-center text-sm text-white/60">3D isn’t available on this device. The list below has every place and its hours.</p>
      )}
    </section>
  );
}
