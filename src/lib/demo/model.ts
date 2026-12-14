/**
 * Demo data model + pure operations. No browser APIs here, so it's unit-testable.
 * Mirrors the database rules: state machine, SLA, guest-visible vs internal notes.
 */
import type { Category, DepartmentSlug, Priority, Status } from "@/lib/domain/schemas";
import { canTransition } from "@/lib/auth/permissions";
import { decideRouting } from "@/lib/routing/decide";
import { CATEGORY_DEPARTMENT } from "@/lib/routing/rules";
import { personById, type Person } from "./people";

export type HistoryEvent = { at: number; from?: Status; to: Status; by: string; note?: string; internal: boolean };
export type Rating = { score: number; comment?: string; at: number };

export type Req = {
  id: string;
  ref: string;
  room?: string;
  location?: string;          // for requests that aren't in a room, e.g. "Sky Pool"
  guestId?: string;
  category: Category;
  department: DepartmentSlug;
  priority: Priority;
  status: Status;
  title: string;
  description: string;
  source: "guest_app" | "concierge" | "staff";
  createdAt: number;
  slaDueAt: number;
  firstResponseAt?: number;
  completedAt?: number;
  assigneeId?: string;
  routedBy: "rules" | "ai" | "ai+rules" | "manual";
  routingNotes: string[];
  history: HistoryEvent[];
  rating?: Rating;
};

export type ChatMsg = { id: string; from: "guest" | "concierge"; text: string; at: number; requestId?: string; source?: string; handoff?: boolean };

export type DemoState = { version: 2; seq: number; requests: Req[]; chats: Record<string, ChatMsg[]> };

export const SLA_MIN: Record<Priority, number> = { urgent: 15, high: 30, normal: 60, low: 240 };
const MIN = 60_000;

export const OPEN: Status[] = ["new", "queued", "assigned", "in_progress", "on_hold", "escalated"];
export const isOpen = (r: Req) => OPEN.includes(r.status);

const refFor = (n: number) => `SR-${String(n).padStart(6, "0")}`;

// ───────────────────────── seed ─────────────────────────

/** Deterministic PRNG so the seed is identical on every machine. */
function rng(seed: number) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

const SEED_TEMPLATES: { title: string; category: Category; weight: number }[] = [
  { title: "Extra towels", category: "housekeeping", weight: 6 },
  { title: "Room cleaning", category: "housekeeping", weight: 5 },
  { title: "Extra pillows", category: "housekeeping", weight: 3 },
  { title: "AC not cooling", category: "maintenance", weight: 3 },
  { title: "Shower drain slow", category: "maintenance", weight: 2 },
  { title: "TV remote not working", category: "maintenance", weight: 2 },
  { title: "In-room breakfast", category: "room_service", weight: 4 },
  { title: "Late-night snack", category: "room_service", weight: 2 },
  { title: "Laundry pickup", category: "laundry", weight: 2 },
  { title: "Dinner reservation", category: "concierge", weight: 2 },
  { title: "Airport transfer", category: "transportation", weight: 2 },
  { title: "Late check-out", category: "front_desk", weight: 2 },
];

const STAFF_FOR: Record<DepartmentSlug, string> = {
  housekeeping: "staff-tomas", engineering: "staff-kenji", "front-desk": "staff-riya", "room-service": "staff-arun", concierge: "staff-lea",
};

export function createSeedState(now: number): DemoState {
  const r = rng(20261214);
  const requests: Req[] = [];
  const pool: (typeof SEED_TEMPLATES)[number][] = SEED_TEMPLATES.flatMap((t) => Array.from({ length: t.weight }, () => t));
  let seq = 1;
  const rooms = () => `${4 + Math.floor(r() * 3)}${String(1 + Math.floor(r() * 20)).padStart(2, "0")}`;

  // 30 days of completed history. Volume rises a little and resolution gets faster over time,
  // so the manager dashboard has a real trend to find.
  for (let day = 29; day >= 1; day--) {
    const perDay = 4 + Math.round((29 - day) / 6) + Math.floor(r() * 3);
    for (let k = 0; k < perDay; k++) {
      const t = pool[Math.floor(r() * pool.length)];
      const created = now - day * 1440 * MIN + Math.floor((7 + r() * 15) * 60) * MIN;
      const priority: Priority = t.category === "maintenance" ? (r() > 0.7 ? "high" : "normal") : r() > 0.85 ? "low" : "normal";
      const dept = CATEGORY_DEPARTMENT[t.category];
      const speedup = 1 - (29 - day) / 60;                   // later days resolve faster
      const resolveMin = Math.round((14 + r() * 70) * speedup);
      const respondMin = 2 + Math.floor(r() * 8);
      const completed = created + resolveMin * MIN;
      const staff = STAFF_FOR[dept];
      requests.push({
        id: `seed-${seq}`, ref: refFor(seq), room: rooms(), category: t.category, department: dept, priority,
        status: "completed", title: t.title, description: "", source: r() > 0.5 ? "concierge" : "guest_app",
        createdAt: created, slaDueAt: created + SLA_MIN[priority] * MIN, firstResponseAt: created + respondMin * MIN,
        completedAt: completed, assigneeId: staff, routedBy: "rules", routingNotes: [],
        history: [
          { at: created, to: "queued", by: "system", note: "Request received", internal: false },
          { at: created + respondMin * MIN, from: "queued", to: "in_progress", by: staff, internal: false },
          { at: completed, from: "in_progress", to: "completed", by: staff, note: "Done", internal: false },
        ],
        rating: r() > 0.55 ? { score: r() > 0.25 ? 5 : r() > 0.4 ? 4 : 3, at: completed + 20 * MIN } : undefined,
      });
      seq++;
    }
  }

  // A few open requests right now, so every queue has something in it.
  const open: [string, Category, Priority, Status, number, string | undefined, string?][] = [
    ["Smoke alarm beeping", "maintenance", "urgent", "queued", 6, "511"],
    ["AC leaking water", "maintenance", "high", "queued", 18, "402", "guest-meera"],
    ["Shower drain slow", "maintenance", "high", "in_progress", 35, "604"],
    ["Two extra towels", "housekeeping", "normal", "in_progress", 22, "402", "guest-meera"],
    ["Room cleaning", "housekeeping", "normal", "queued", 9, "415"],
    ["Pool towel station empty", "housekeeping", "low", "queued", 40, undefined],
    ["In-room breakfast for 2 at 08:00", "room_service", "normal", "assigned", 12, "518", "guest-daniel"],
    ["Late check-out until 13:00", "front_desk", "normal", "queued", 25, "518", "guest-daniel"],
    ["Table for two tonight", "concierge", "normal", "queued", 14, "509"],
  ];
  for (const [title, category, priority, status, ago, room, guestId] of open) {
    const created = now - ago * MIN;
    const dept = CATEGORY_DEPARTMENT[category];
    const working = status === "in_progress" || status === "assigned";
    const staff = STAFF_FOR[dept];
    const history: HistoryEvent[] = [{ at: created, to: "queued", by: "system", note: "Request received", internal: false }];
    if (working) history.push({ at: created + 4 * MIN, from: "queued", to: status, by: staff, note: status === "in_progress" ? "On my way" : undefined, internal: false });
    requests.push({
      id: `open-${seq}`, ref: refFor(seq), room, location: room ? undefined : "Sky Pool", guestId, category, department: dept, priority, status,
      title, description: "", source: guestId ? "concierge" : "staff", createdAt: created, slaDueAt: created + SLA_MIN[priority] * MIN,
      firstResponseAt: working ? created + 4 * MIN : undefined, assigneeId: working ? staff : undefined,
      routedBy: "rules", routingNotes: [], history,
    });
    seq++;
  }

  const meeraChat: ChatMsg[] = [
    { id: "c1", from: "concierge", text: "Good evening, Meera. I’m the Aurelia concierge. Ask me anything about the hotel, or tell me what you need and I’ll send it to the right team.", at: now - 40 * MIN },
  ];
  return { version: 2, seq, requests, chats: { "guest-meera": meeraChat, "guest-daniel": [] } };
}

// ───────────────────────── operations ─────────────────────────

export class DemoError extends Error {}

/** Guest-originated request. Room comes from the guest's stay, never from the message. */
export function createGuestRequest(
  s: DemoState, guest: Person, message: string, now: number,
  opts: { source?: Req["source"]; title?: string; category?: Category } = {},
): { state: DemoState; request: Req } {
  if (guest.role !== "guest" || !guest.room) throw new DemoError("Only a guest with an active stay can create a request");
  const text = message.trim();
  if (text.length < 3) throw new DemoError("Please describe what you need");

  const d = decideRouting(text);
  let { category, priority } = d.applied;
  const notes = [...d.reasons];
  if (opts.category && opts.category !== category) {
    notes.push(`Guest picked "${opts.category}"`);
    category = opts.category;
  }
  // Same rule as the database: a guest can't make something urgent; only a safety rule can.
  if (priority === "urgent" && !d.urgentRule) priority = "high";
  const department = CATEGORY_DEPARTMENT[category];

  const req: Req = {
    id: `r-${now}-${s.seq}`, ref: refFor(s.seq), room: guest.room, guestId: guest.id,
    category, department, priority, status: "queued",
    title: opts.title ?? d.applied.title, description: text, source: opts.source ?? "guest_app",
    createdAt: now, slaDueAt: now + SLA_MIN[priority] * MIN, routedBy: d.appliedBy === "rules" ? "rules" : d.appliedBy,
    routingNotes: d.urgentRule ? [`Safety rule: "${d.urgentRule}"`, ...notes] : notes,
    history: [{ at: now, to: "queued", by: "system", note: "Request received", internal: false }],
  };
  return { state: { ...s, seq: s.seq + 1, requests: [req, ...s.requests] }, request: req };
}

export function canActOn(actor: Person, r: Req) {
  if (actor.role === "hotel_manager" || actor.role === "hotel_admin" || actor.role === "super_admin") return true;
  if (actor.role === "staff" || actor.role === "department_head") return actor.department === r.department;
  return false;
}

export function transition(s: DemoState, id: string, to: Status, actor: Person, now: number, note?: string, internal = false): DemoState {
  const r = s.requests.find((x) => x.id === id);
  if (!r) throw new DemoError("Request not found");
  if (!canActOn(actor, r)) throw new DemoError("You can only update requests for your department");
  if (!canTransition(r.status, to)) throw new DemoError(`Can't move from ${r.status} to ${to}`);
  const next: Req = {
    ...r,
    status: to,
    assigneeId: (to === "in_progress" || to === "assigned") && !r.assigneeId ? actor.id : r.assigneeId,
    firstResponseAt: r.firstResponseAt ?? (to === "assigned" || to === "in_progress" ? now : undefined),
    completedAt: to === "completed" ? now : r.completedAt,
    history: [...r.history, { at: now, from: r.status, to, by: actor.id, note: note?.trim() || undefined, internal }],
  };
  return { ...s, requests: s.requests.map((x) => (x.id === id ? next : x)) };
}

export function addNote(s: DemoState, id: string, actor: Person, note: string, internal: boolean, now: number): DemoState {
  const r = s.requests.find((x) => x.id === id);
  if (!r || !canActOn(actor, r)) throw new DemoError("Not allowed");
  if (!note.trim()) return s;
  const ev: HistoryEvent = { at: now, from: r.status, to: r.status, by: actor.id, note: note.trim(), internal }; // from === to marks a note
  return { ...s, requests: s.requests.map((x) => (x.id === id ? { ...x, history: [...x.history, ev] } : x)) };
}

export function rate(s: DemoState, id: string, guest: Person, score: number, comment: string | undefined, now: number): DemoState {
  const r = s.requests.find((x) => x.id === id);
  if (!r || r.guestId !== guest.id) throw new DemoError("Not your request");
  if (r.status !== "completed") throw new DemoError("You can rate a request once it's done");
  if (score < 1 || score > 5) throw new DemoError("Rating must be 1–5");
  return { ...s, requests: s.requests.map((x) => (x.id === id ? { ...x, rating: { score, comment: comment?.trim() || undefined, at: now } } : x)) };
}

export function cancelByGuest(s: DemoState, id: string, guest: Person, now: number): DemoState {
  const r = s.requests.find((x) => x.id === id);
  if (!r || r.guestId !== guest.id) throw new DemoError("Not your request");
  if (r.status !== "queued" && r.status !== "new") throw new DemoError("This request is already being handled");
  return { ...s, requests: s.requests.map((x) => (x.id === id ? { ...x, status: "cancelled" as Status, history: [...x.history, { at: now, from: x.status, to: "cancelled" as Status, by: guest.id, note: "Cancelled by guest", internal: false }] } : x)) };
}

/** What a guest may see: never internal notes, never other guests' requests. */
export function guestView(s: DemoState, guest: Person): Req[] {
  return s.requests
    .filter((r) => r.guestId === guest.id)
    .map((r) => ({ ...r, history: r.history.filter((h) => !h.internal), routingNotes: [] }));
}

export function staffView(s: DemoState, actor: Person): Req[] {
  return s.requests.filter((r) => canActOn(actor, r));
}

export const whoName = (id: string) => (id === "system" ? "STAYIQ" : personById(id)?.name ?? "Staff");

/** Staff logs a request on a guest's behalf (e.g. a phone call to the front desk). */
export function createStaffRequest(s: DemoState, actor: Person, where: string, message: string, now: number): { state: DemoState; request: Req } {
  if (actor.role === "guest") throw new DemoError("Not allowed");
  const text = message.trim();
  if (text.length < 3) throw new DemoError("Please describe the request");
  const room = where.trim();
  const isRoom = /^\d{3}$/.test(room);
  if (!room) throw new DemoError("Add a room number or location");
  const d = decideRouting(text);
  const priority = d.applied.priority === "urgent" && !d.urgentRule ? "high" : d.applied.priority;
  const req: Req = {
    id: `r-${now}-${s.seq}`, ref: refFor(s.seq), room: isRoom ? room : undefined, location: isRoom ? undefined : room,
    category: d.applied.category, department: d.applied.department, priority, status: "queued",
    title: d.applied.title, description: text, source: "staff", createdAt: now, slaDueAt: now + SLA_MIN[priority] * MIN,
    routedBy: "rules", routingNotes: [`Logged by ${actor.name}`, ...d.reasons],
    history: [{ at: now, to: "queued", by: actor.id, note: "Logged by staff", internal: false }],
  };
  return { state: { ...s, seq: s.seq + 1, requests: [req, ...s.requests] }, request: req };
}
