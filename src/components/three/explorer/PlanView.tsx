"use client";

import { GRID, PRIORITY_COLOR, type MapFloor, type MapRequest } from "@/lib/demo/aurelia";
import { KIND_COLOR, STATUS_COLOR, roomSize, type Selection } from "./layout";
import type { ExplorerMode } from "./HotelExplorer";

/** 2D floor plan: same data and selection as the 3D view. Also the no-WebGL / reduced-motion fallback. */
export function PlanView({ floor, mode, selection, onSelect, requests, guestRoom }: {
  floor: MapFloor; mode: ExplorerMode; selection: Selection; onSelect: (s: Selection) => void;
  requests: MapRequest[]; guestRoom: string;
}) {
  const U = 60, P = 20;
  const W = GRID.cols * U + P * 2, H = GRID.rows * U + P * 2;
  const s = roomSize(floor.level);
  const pins = mode === "staff" ? requests.filter((r) => r.level === floor.level) : [];
  const key = (fn: () => void) => (e: React.KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); } };

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full max-h-[420px] w-full" role="group" aria-label={`Floor plan, ${floor.name}`}>
      <rect x={P - 6} y={P - 6} width={GRID.cols * U + 12} height={GRID.rows * U + 12} rx="12" fill="#ffffff" stroke="#e2dbce" />
      {floor.rooms.length > 0 && <rect x={P} y={P + U} width={GRID.cols * U} height={U * 2} fill="#efe9de" />}
      {floor.rooms.map((r) => {
        const sel = selection?.kind === "room" && selection.id === r.number;
        const mine = mode === "guest" && r.number === guestRoom;
        const fill = mode === "staff" ? STATUS_COLOR[r.status] : mine ? "#a88454" : "#f6f3ed";
        const pick = () => onSelect({ kind: "room", level: floor.level, id: r.number });
        return (
          <g key={r.number} role="button" tabIndex={0} aria-label={`Room ${r.number}${mine ? ", your room" : ""}`} onClick={pick} onKeyDown={key(pick)} className="cursor-pointer">
            <rect x={P + r.x * U + 3} y={P + r.y * U + 3} width={s.w * U - 6} height={U - 6} rx="5"
                  fill={fill} stroke={sel ? "#1e3a32" : "#e2dbce"} strokeWidth={sel ? 2.5 : 1} />
            <text x={P + r.x * U + (s.w * U) / 2} y={P + r.y * U + U / 2 + 4} textAnchor="middle" fontSize="12" fontWeight={mine ? 700 : 500} fill={mine ? "#fff" : "#47433c"}>{r.number}</text>
          </g>
        );
      })}
      {floor.amenities.filter((a) => mode === "staff" || a.guestVisible).map((a) => {
        const sel = selection?.kind === "amenity" && selection.id === a.slug;
        const pick = () => onSelect({ kind: "amenity", level: floor.level, id: a.slug });
        return (
          <g key={a.slug} role="button" tabIndex={0} aria-label={a.name} className="cursor-pointer" onClick={pick} onKeyDown={key(pick)}>
            <rect x={P + a.x * U + 3} y={P + a.y * U + 3} width={a.w * U - 6} height={a.h * U - 6} rx="8"
                  fill={KIND_COLOR[a.kind]} stroke={sel ? "#1e3a32" : "transparent"} strokeWidth="2.5" />
            <text x={P + (a.x + a.w / 2) * U} y={P + (a.y + a.h / 2) * U + 5} textAnchor="middle" fontSize="14" fill="#1b1a17" fontWeight="600">{a.name}</text>
          </g>
        );
      })}
      {pins.map((r, i) => {
        const room = r.room ? floor.rooms.find((x) => x.number === r.room) : undefined;
        const am = r.amenity ? floor.amenities.find((x) => x.slug === r.amenity) : undefined;
        if (!room && !am) return null;
        const same = pins.slice(0, i).filter((q) => q.room === r.room && q.amenity === r.amenity).length;
        const cx = (room ? P + (room.x + s.w / 2) * U : P + (am!.x + am!.w / 2) * U) - 12 + same * 16;
        const cy = room ? P + room.y * U + 12 : P + am!.y * U + 16;
        const pick = () => onSelect({ kind: "request", level: floor.level, id: r.ref });
        return (
          <g key={r.ref} role="button" tabIndex={0} aria-label={`${r.ref}: ${r.title}, ${r.priority} priority`} className="cursor-pointer" onClick={pick} onKeyDown={key(pick)}>
            <circle cx={cx} cy={cy} r="8" fill={PRIORITY_COLOR[r.priority]} stroke="#fff" strokeWidth="2.5" />
          </g>
        );
      })}
    </svg>
  );
}
