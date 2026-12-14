"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { ButtonLink, cx } from "@/components/ui";
import { AURELIA, type MapRequest } from "@/lib/demo/aurelia";
import { useCapabilities } from "@/lib/useCapabilities";

const HeroScene = dynamic(() => import("@/components/three/HeroScene"), { ssr: false });

type Chapter = { at: number; kicker: string; title: React.ReactNode; body: string; side: "left" | "right" };

const CHAPTERS: Chapter[] = [
  { at: 0, kicker: "The Aurelia Grand · powered by STAYIQ", side: "left",
    title: <>Intelligence behind <em className="text-[#e6cf9b]">every stay.</em></>,
    body: "Guests ask once. The right team gets it instantly. Managers see what’s working." },
  { at: 0.25, kicker: "For guests", side: "left",
    title: <>Swim above the skyline. <em className="text-[#e6cf9b]">Book it in one tap.</em></>,
    body: "Every place in the hotel, its hours and a button to book or ask — in their pocket, no app to install." },
  { at: 0.5, kicker: "For your teams", side: "right",
    title: <>Every request finds <em className="text-[#e6cf9b]">the right team</em> in seconds.</>,
    body: "“The AC in 402 is leaking” becomes an engineering job, marked high, on the right phone. Safety issues jump the queue." },
  { at: 0.75, kicker: "For managers", side: "left",
    title: <>Open any floor. <em className="text-[#e6cf9b]">See it live.</em></>,
    body: "Where the work is, what’s overdue, and how every department is doing — from the same data the staff use." },
  { at: 1, kicker: "STAYIQ", side: "left",
    title: <>Run every stay with <em className="text-[#e6cf9b]">intelligence.</em></>,
    body: "Try it now as a guest, a housekeeper or the general manager." },
];

// Illustrative requests for the story (the live demo uses real data)
const STORY_PINS: MapRequest[] = [
  { id: "h1", ref: "SR-000241", room: "402", level: 4, title: "AC leaking", department: "Engineering", priority: "high", status: "queued" },
  { id: "h2", ref: "SR-000243", room: "511", level: 5, title: "Smoke alarm beeping", department: "Engineering", priority: "urgent", status: "queued" },
  { id: "h3", ref: "SR-000237", room: "518", level: 5, title: "Breakfast for 2", department: "In-Room Dining", priority: "normal", status: "assigned" },
  { id: "h4", ref: "SR-000239", room: "604", level: 6, title: "Shower drain slow", department: "Engineering", priority: "high", status: "in_progress" },
  { id: "h5", ref: "SR-000245", room: "409", level: 4, title: "Extra towels", department: "Housekeeping", priority: "normal", status: "in_progress" },
];

const chapterAt = (p: number) => (p < 0.14 ? 0 : p < 0.38 ? 1 : p < 0.62 ? 2 : p < 0.88 ? 3 : 4);

/** Pinned, scroll-driven 3D hero. Reduced motion → one still, interactive frame. */
export function Hero3D() {
  const caps = useCapabilities();
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [chapter, setChapter] = useState(0);
  const [ready, setReady] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [p, setP] = useState(0);
  const film = caps.ready && !caps.reducedMotion;
  const show3d = caps.ready && caps.webgl;

  useEffect(() => {
    const onScroll = () => {
      const el = section.current; if (!el) return;
      const r = el.getBoundingClientRect();
      const range = Math.max(1, r.height - window.innerHeight);
      const v = Math.max(0, Math.min(1, -r.top / range));
      progress.current = v;
      setP(Math.round(v * 200) / 200);
      setChapter((c) => { const n = chapterAt(v); if (n !== c) setPicked(null); return n; });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); };
  }, []);

  const goTo = (i: number) => {
    const el = section.current; if (!el) return;
    const range = el.offsetHeight - window.innerHeight;
    window.scrollTo({ top: el.offsetTop + range * CHAPTERS[i].at, behavior: caps.reducedMotion ? "auto" : "smooth" });
  };

  const activeLevel = picked ?? (chapter === 3 ? 4 : null);
  const floor = picked !== null ? AURELIA.floors.find((f) => f.level === picked) : null;
  const hovered = hover !== null ? AURELIA.floors.find((f) => f.level === hover) : null;
  const c = CHAPTERS[chapter];
  const showPins = chapter === 2 || chapter === 3;
  const pins = useMemo(() => STORY_PINS, []);

  return (
    <section ref={section} id="hero" aria-label="STAYIQ introduction" className="relative bg-[#08130f] text-white" style={{ height: film ? "460svh" : "100svh" }}>
      <div className="sticky top-0 h-[100svh] min-h-[600px] overflow-hidden">
        {/* poster / fallback */}
        <div className="absolute inset-0 bg-[radial-gradient(70%_50%_at_25%_62%,#d39a5e40_0%,transparent_60%),linear-gradient(180deg,#050d0b_0%,#10302a_62%,#3a2e22_100%)]" />

        {show3d && (
          <div className="absolute inset-0 transition-opacity duration-[1600ms]" style={{ opacity: ready ? 1 : 0 }}>
            <HeroScene progress={progress} activeLevel={activeLevel} hoverLevel={hover ?? picked} onFloorHover={setHover}
                       onFloorPick={(l) => setPicked((x) => (x === l ? null : l))} showPins={showPins} requests={pins}
                       lowPower={caps.lowPower} intro={film} onReady={() => setReady(true)} />
          </div>
        )}

        {/* scrims for legibility */}
        <div className={cx("pointer-events-none absolute inset-y-0 w-full transition-[left,right] duration-700 md:w-[58%]",
          c.side === "left" ? "left-0 bg-gradient-to-r" : "right-0 bg-gradient-to-l", "hidden from-[#08130f]/85 via-[#08130f]/40 to-transparent md:block")} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#08130f] via-[#08130f]/75 to-transparent md:h-40 md:from-[#08130f]/80 md:via-transparent" />

        {/* chapter copy */}
        <div className="pointer-events-none relative z-10 mx-auto flex h-full max-w-6xl items-end px-5 pb-16 pt-16 md:items-center md:pb-0">
          <div key={chapter} className={cx("max-w-xl fade-up", c.side === "right" && "md:ml-auto md:text-right")}>
            <p className="text-[0.7rem] font-semibold tracking-[0.28em] text-[#d9c39a] uppercase">{c.kicker}</p>
            <h1 className={cx("font-display mt-5 leading-[0.95]", chapter === 0 ? "text-[clamp(3.1rem,7.4vw,6.6rem)]" : "text-[clamp(2.4rem,5.4vw,4.8rem)]")}
                aria-level={chapter === 0 ? 1 : 2} role={chapter === 0 ? undefined : "heading"}>
              {c.title}
            </h1>
            <p className={cx("mt-6 max-w-md text-lg leading-relaxed text-white/80", c.side === "right" && "md:ml-auto")}>{c.body}</p>
            {(chapter === 0 || chapter === 4) && (
              <div className={cx("pointer-events-auto mt-9 flex flex-wrap gap-3", c.side === "right" && "md:justify-end")}>
                <ButtonLink href="/login" size="lg" className="!bg-[#e6cf9b] !text-[#0b1a15] shadow-[0_0_50px_-8px_rgba(230,207,155,.65)] hover:!bg-white">Try the live demo</ButtonLink>
                {chapter === 0
                  ? <button onClick={() => goTo(1)} className="h-12 rounded-full border border-white/25 px-6 text-[0.95rem] font-semibold backdrop-blur hover:bg-white/10">See it in motion ↓</button>
                  : <ButtonLink href="/contact" size="lg" variant="ghost" className="border border-white/25 !text-white backdrop-blur hover:!bg-white/10">Talk to us</ButtonLink>}
              </div>
            )}
          </div>
        </div>

        {/* chapter rail (ref 05) */}
        <nav aria-label="Story" className="absolute right-4 top-1/2 z-10 hidden -translate-y-1/2 sm:block md:right-8">
          <ol className="flex flex-col gap-3">
            {CHAPTERS.map((x, i) => (
              <li key={i}>
                <button onClick={() => goTo(i)} aria-current={chapter === i ? "step" : undefined} className="group flex items-center justify-end gap-3">
                  <span className={cx("text-[0.65rem] tracking-[0.18em] uppercase transition", chapter === i ? "text-white" : "text-white/0 group-hover:text-white/60")}>{x.kicker.split(" · ")[0]}</span>
                  <span className={cx("block rounded-full transition-all", chapter === i ? "h-8 w-1.5 bg-[#e6cf9b]" : "h-1.5 w-1.5 bg-white/40 group-hover:bg-white")} />
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {/* floor hover / pick caption */}
        <div aria-live="polite" className="absolute right-5 top-20 z-10 w-72 md:bottom-8 md:right-20 md:top-auto">
          {floor ? (
            <div key={floor.level} className="fade-up rounded-2xl border border-white/15 bg-[#08130f]/75 p-4 backdrop-blur-md">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[0.65rem] font-semibold tracking-[0.2em] text-[#d9c39a] uppercase">{floor.code === "G" ? "Ground" : floor.code === "R" ? "Rooftop" : `Floor ${floor.code}`}</p>
                  <p className="font-display mt-1 text-2xl">{floor.name}</p>
                </div>
                <button onClick={() => setPicked(null)} aria-label="Close floor" className="grid h-7 w-7 place-items-center rounded-full bg-white/10 text-xs hover:bg-white/20">✕</button>
              </div>
              <p className="mt-1 text-sm text-white/70">{floor.tagline}</p>
              <ul className="mt-3 space-y-1 text-xs text-white/80">
                {floor.amenities.filter((a) => a.guestVisible).map((a) => <li key={a.slug} className="flex justify-between gap-3"><span>{a.name}</span><span className="text-white/55 num">{a.hours.split(" · ")[0]}</span></li>)}
                {floor.rooms.length > 0 && <li className="text-white/60">{floor.rooms.length} {floor.rooms[0].type} rooms</li>}
              </ul>
            </div>
          ) : hovered ? (
            <p className="ml-auto w-fit rounded-full border border-white/15 bg-[#08130f]/70 px-4 py-2 text-xs backdrop-blur">
              <span className="text-[#e6cf9b]">{hovered.code}</span> · {hovered.name} <span className="text-white/50">— click to open</span>
            </p>
          ) : chapter === 0 && ready ? (
            <p className="hidden text-right text-xs text-white/55 md:block">Drag to look around · hover a floor · scroll to explore</p>
          ) : null}
        </div>

        {/* scroll progress */}
        {film && <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10"><div className="h-full bg-[#e6cf9b] transition-[width] duration-150" style={{ width: `${p * 100}%` }} /></div>}
        {film && chapter === 0 && (
          <div className="pointer-events-none absolute bottom-8 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[0.6rem] tracking-[0.3em] text-white/50 uppercase md:flex">
            Scroll
            <span className="relative block h-9 w-px overflow-hidden bg-white/15"><span className="absolute inset-x-0 top-0 h-1/2 animate-[scrollcue_1.8s_ease-in-out_infinite] bg-[#e6cf9b]" /></span>
          </div>
        )}
      </div>
    </section>
  );
}
