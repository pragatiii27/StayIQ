import { AURELIA, GRID, type MapAmenity, type MapFloor, type MapRequest, type MapRoom } from "@/lib/demo/aurelia";
import type { Req } from "@/lib/demo/model";
import { DEPARTMENT_LABEL } from "@/lib/demo/people";

export const CELL = 1.1;
export const FLOOR_H = 1.5;
export const FOOT_W = GRID.cols * CELL;
export const FOOT_D = GRID.rows * CELL;

export type Selection =
  | { kind: "room"; level: number; id: string }
  | { kind: "amenity"; level: number; id: string }
  | { kind: "request"; level: number; id: string }
  | null;

export const floorY = (level: number) => level * FLOOR_H;

/** grid cell rect → centre in world units (y = floor top) */
export function cellCentre(x: number, y: number, w: number, h: number) {
  return { x: (x + w / 2 - GRID.cols / 2) * CELL, z: (y + h / 2 - GRID.rows / 2) * CELL };
}

export const roomSize = (level: number) => (level === 6 ? { w: 2.5, h: 1 } : { w: 1, h: 1 });

export function requestAnchor(r: MapRequest, floors: MapFloor[] = AURELIA.floors) {
  const f = floors.find((fl) => fl.level === r.level);
  if (!f) return null;
  if (r.room) {
    const room = f.rooms.find((x: MapRoom) => x.number === r.room);
    if (!room) return null;
    const s = roomSize(f.level);
    return cellCentre(room.x, room.y, s.w, s.h);
  }
  const a = f.amenities.find((x: MapAmenity) => x.slug === r.amenity);
  return a ? cellCentre(a.x, a.y, a.w, a.h) : null;
}

export const KIND_COLOR: Record<MapAmenity["kind"], string> = {
  lobby: "#e9dfcc", reception: "#d6c29b", concierge: "#c9a874", restaurant: "#c99572", bar: "#a68198",
  spa: "#9fbfb3", fitness: "#9db2c8", conference: "#bdbfc6", pool: "#7fc6d2", service: "#8b8780",
};

export const STATUS_COLOR: Record<MapRoom["status"], string> = {
  occupied: "#dcd6cc", available: "#a9c9b3", cleaning: "#e7c78a", out_of_order: "#d98e80",
};

export const GUEST_ROOM = "402"; // demo guest Meera Kapoor's room

/** Live open request → map pin. Room "402" is level 4; non-room requests use their location. */
export function toMapRequest(r: Req): MapRequest | null {
  if (r.room) {
    const level = Number(r.room[0]);
    if (!AURELIA.floors.some((f) => f.level === level && f.rooms.some((x) => x.number === r.room))) return null;
    return { id: r.id, ref: r.ref, room: r.room, level, title: r.title, department: DEPARTMENT_LABEL[r.department], priority: r.priority, status: r.status };
  }
  if (r.location === "Sky Pool") return { id: r.id, ref: r.ref, amenity: "sky-pool", level: 7, title: r.title, department: DEPARTMENT_LABEL[r.department], priority: r.priority, status: r.status };
  return null;
}
