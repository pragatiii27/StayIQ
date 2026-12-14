"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AURELIA, PRIORITY_COLOR, type MapRequest } from "@/lib/demo/aurelia";
import { useCapabilities } from "@/lib/useCapabilities";
import { GUEST_ROOM, KIND_COLOR, type Selection } from "./layout";
import { PlanView } from "./PlanView";
export type ExplorerMode = "guest" | "staff";

const HotelScene = dynamic(() => import("../HotelScene"), {
  ssr: false,
  loading: () => <div className="grid h-full place-items-center text-sm text-muted">Loading the floor map…</div>,
});

const FLOORS_DESC = [...AURELIA.floors].sort((a, b) => b.level - a.level);
const floorName = (code: string) => (code === "G" ? "Ground floor" : code === "R" ? "Rooftop" : `Floor ${code}`);

/**
 * Floor map. Guests: find facilities and their room. Staff: see where open requests are.
 * 3D when the device supports it, with a 2D plan that does the same job (and is the fallback).
 */
export function HotelExplorer({ mode, requests = [], guestRoom = GUEST_ROOM, openHref, stacked = false }: {
  mode: ExplorerMode;
  stacked?: boolean;          // list under the map (narrow pages like the guest app)
  requests?: MapRequest[];
  guestRoom?: string;
  openHref?: (r: MapRequest) => string;
}) {
  const caps = useCapabilities();
  const [view, setView] = useState<"3d" | "plan">("3d");
  const [activeLevel, setActiveLevel] = useState<number | null>(null);
  const [selection, setSelection] = useState<Selection>(null);
  const [running, setRunning] = useState(true);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!box.current) return;
    const io = new IntersectionObserver(([e]) => setRunning(e.isIntersecting));
    io.observe(box.current);
    return () => io.disconnect();
  }, []);

  const use3d = caps.ready && caps.webgl && !caps.reducedMotion && view === "3d";
  const floor = activeLevel === null ? null : AURELIA.floors.find((f) => f.level === activeLevel)!;
  const planFloor = floor ?? AURELIA.floors.find((f) => f.level === (mode === "guest" ? Number(guestRoom[0]) : 0))!;

  const pickFloor = useCallback((lvl: number | null) => { setSelection(null); setActiveLevel(lvl); }, []);
  const select = useCallback((s: Selection) => { setSelection(s); if (s) setActiveLevel(s.level); }, []);

  const renderCard = useCallback(
    (s: NonNullable<Selection>) => <InfoCard s={s} mode={mode} requests={requests} guestRoom={guestRoom} openHref={openHref} onClose={() => setSelection(null)} />,
    [mode, requests, guestRoom, openHref],
  );

  const items = useMemo(() => {
    const f = floor ?? planFloor;
    const list: { id: string; kind: "room" | "amenity" | "request"; label: string; sub: string; dot?: string }[] = [];
    if (mode === "staff") {
      for (const r of requests.filter((q) => q.level === f.level)) {
        list.push({ id: r.ref, kind: "request", label: r.title, sub: `${r.room ? `Room ${r.room}` : f.name} · ${r.department}`, dot: PRIORITY_COLOR[r.priority] });
      }
    }
    if (mode === "guest" && f.rooms.some((r) => r.number === guestRoom)) list.push({ id: guestRoom, kind: "room", label: `Your room · ${guestRoom}`, sub: f.rooms[0].type, dot: "#a88454" });
    for (const a of f.amenities.filter((x) => mode === "staff" || x.guestVisible)) list.push({ id: a.slug, kind: "amenity", label: a.name, sub: a.hours, dot: KIND_COLOR[a.kind] });
    return { floor: f, list };
  }, [floor, planFloor, mode, requests, guestRoom]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { if (selection) setSelection(null); else setActiveLevel(null); }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      pickFloor(Math.max(0, Math.min(7, (activeLevel ?? (e.key === "ArrowUp" ? -1 : 8)) + (e.key === "ArrowUp" ? 1 : -1))));
    }
  };

  return (
    <div className={`grid gap-4 ${stacked ? "" : "lg:grid-cols-[1fr_300px]"}`} onKeyDown={onKey}>
      <div ref={box} className="card relative h-[min(68dvh,640px)] overflow-hidden !bg-[#f1ede5] p-0">
        {use3d ? (
          <HotelScene mode={mode} mood="day" activeLevel={activeLevel} selection={selection} onSelect={select} onFloor={pickFloor}
                      renderCard={renderCard} requests={requests} guestRoom={guestRoom} lowPower={caps.lowPower} running={running} />
        ) : (
          <div className="flex h-full items-center justify-center p-4 pr-16">
            <PlanView floor={planFloor} mode={mode} selection={selection} onSelect={select} requests={requests} guestRoom={guestRoom} />
          </div>
        )}

        <div className="pointer-events-none absolute left-4 top-4">
          <p className="text-xs font-semibold text-muted">{floor ? floor.name : use3d ? "Whole building" : planFloor.name}</p>
          <p className="font-display text-3xl leading-tight">{floor ? floorName(floor.code) : use3d ? "All floors" : floorName(planFloor.code)}</p>
        </div>

        {caps.ready && caps.webgl && (
          <div role="radiogroup" aria-label="Map view" className="absolute bottom-4 left-4 flex rounded-full border border-line bg-surface p-1 shadow-sm">
            {(["3d", "plan"] as const).map((v) => (
              <button key={v} role="radio" aria-checked={view === v} onClick={() => setView(v)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${view === v ? "bg-forest text-white" : "text-ink-2"}`}>
                {v === "3d" ? "3D" : "Plan"}
              </button>
            ))}
          </div>
        )}

        {/* floor rail */}
        <nav aria-label="Floors" className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col gap-1 rounded-full border border-line bg-surface p-1 shadow-sm">
          {FLOORS_DESC.map((f) => {
            const active = (activeLevel ?? (use3d ? -1 : planFloor.level)) === f.level;
            const has = mode === "staff" && requests.some((r) => r.level === f.level);
            const mine = mode === "guest" && Number(guestRoom[0]) === f.level;
            return (
              <button key={f.level} onClick={() => pickFloor(active && use3d ? null : f.level)} aria-pressed={active}
                      aria-label={`${f.name}${has ? ", has open requests" : ""}${mine ? ", your floor" : ""}`}
                      className={`relative grid h-8 w-8 place-items-center rounded-full text-xs font-bold transition num ${active ? "bg-forest text-white" : "text-ink-2 hover:bg-sand"}`}>
                {f.code}
                {has && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-[var(--st-urgent)]" />}
                {mine && !active && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-brass" />}
              </button>
            );
          })}
        </nav>

        {!use3d && selection && (
          <div className="absolute left-1/2 top-4 -translate-x-1/2">{renderCard(selection)}</div>
        )}
      </div>

      {/* list: the accessible way to do everything the map does */}
      <aside className="card p-4">
        <p className="text-sm font-semibold">{items.floor.name}</p>
        <p className="text-xs text-muted">{items.floor.tagline}</p>
        <ul className="mt-4 space-y-1">
          {items.list.length === 0 && <li className="text-sm text-muted">{mode === "staff" ? "No open requests on this floor." : "Guest rooms."}</li>}
          {items.list.map((l) => (
            <li key={l.kind + l.id}>
              <button onClick={() => select({ kind: l.kind, level: items.floor.level, id: l.id })}
                      className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-sand ${selection?.id === l.id ? "bg-sand" : ""}`}>
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full" style={{ background: l.dot }} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{l.label}</span>
                  <span className="block truncate text-xs text-muted">{l.sub}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-4 border-t border-line pt-3 text-xs text-muted">Tip: use ↑ ↓ to change floors{use3d ? ", drag to turn the building" : ""}.</p>
      </aside>
    </div>
  );
}

function InfoCard({ s, mode, requests, guestRoom, openHref, onClose }: {
  s: NonNullable<Selection>; mode: ExplorerMode; requests: MapRequest[]; guestRoom: string;
  openHref?: (r: MapRequest) => string; onClose: () => void;
}) {
  const floor = AURELIA.floors.find((f) => f.level === s.level)!;
  let kicker = "", title = "", body = "";
  let actions: { label: string; href: string }[] = [];

  if (s.kind === "amenity") {
    const a = floor.amenities.find((x) => x.slug === s.id)!;
    kicker = floor.name; title = a.name; body = `${a.description} ${a.hours}.`;
    if (mode === "guest") actions = [{ label: a.kind === "spa" || a.kind === "restaurant" ? "Book via concierge" : "Ask the concierge", href: `/stay/concierge?ask=${encodeURIComponent(a.kind === "spa" || a.kind === "restaurant" ? `I'd like to book ${a.name}` : `Tell me about ${a.name}`)}` }];
  } else if (s.kind === "room") {
    const r = floor.rooms.find((x) => x.number === s.id)!;
    const mine = mode === "guest" && r.number === guestRoom;
    kicker = `${floor.name} · ${r.type}`;
    title = mine ? `Your room · ${r.number}` : `Room ${r.number}`;
    if (mode === "staff") {
      const open = requests.filter((q) => q.room === r.number);
      body = open.length ? open.map((q) => q.title).join(" · ") : "No open requests.";
      actions = open.slice(0, 2).map((q) => ({ label: `Open ${q.ref}`, href: openHref?.(q) ?? "/ops" }));
    } else {
      body = mine ? "Lifts are in the centre of the corridor." : "A guest room.";
      if (mine) actions = [{ label: "Request something", href: "/stay" }];
    }
  } else {
    const r = requests.find((q) => q.ref === s.id);
    if (!r) return null;
    kicker = `${r.ref} · ${r.room ? `Room ${r.room}` : floor.name}`; title = r.title;
    body = `${r.department} · ${r.priority} priority`;
    actions = [{ label: "Open request", href: openHref?.(r) ?? "/ops" }];
  }

  return (
    <div className="w-[min(78vw,280px)] rounded-2xl border border-line bg-surface p-4 text-left text-ink shadow-[0_20px_50px_-20px_rgba(27,26,23,.35)] fade-up">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-[0.7rem] font-semibold text-muted">{kicker}</p>
          <p className="mt-0.5 font-semibold leading-tight">{title}</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sand text-xs">✕</button>
      </div>
      {body && <p className="mt-2 text-xs leading-relaxed text-ink-2">{body}</p>}
      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {actions.map((a) => (
            <Link key={a.label} href={a.href} className="rounded-full bg-forest px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-2">{a.label}</Link>
          ))}
        </div>
      )}
    </div>
  );
}
