import type { Role, Status } from "@/lib/domain/schemas";

/**
 * Server-side permission checks. Mirrors the RLS policies in supabase/migrations.
 * Both layers must agree; tests cover this file, SQL tests cover RLS.
 */

export type Actor = {
  userId: string;
  role: Role;
  hotelId: string | null;      // null only for super_admin acting platform-wide
  departmentId?: string | null;
  staffId?: string | null;
  activeStayId?: string | null;
};

export type RequestRef = {
  hotelId: string;
  departmentId: string | null;
  stayId: string | null;
  assignedStaffId?: string | null;
};

export type Action =
  | "request.view" | "request.create" | "request.transition" | "request.assign"
  | "request.note.internal" | "request.view.internal"
  | "analytics.view" | "knowledge.edit" | "hotel.settings" | "tenants.manage" | "audit.view" | "map.requests";

const MANAGERS: Role[] = ["hotel_admin", "hotel_manager"];
const STAFFISH: Role[] = ["department_head", "staff"];

export function sameHotel(actor: Actor, hotelId: string) {
  return actor.role === "super_admin" || actor.hotelId === hotelId;
}

export function can(actor: Actor, action: Action, req?: RequestRef): boolean {
  if (actor.role === "super_admin") return true;
  if (req && !sameHotel(actor, req.hotelId)) return false;

  const inDept = !!req && !!actor.departmentId && req.departmentId === actor.departmentId;
  const ownStay = !!req && !!actor.activeStayId && req.stayId === actor.activeStayId;

  switch (action) {
    case "request.view":
      if (!req) return false;
      if (MANAGERS.includes(actor.role)) return true;
      if (STAFFISH.includes(actor.role)) return inDept;
      return actor.role === "guest" && ownStay;
    case "request.create":
      return actor.role === "guest" ? !!actor.activeStayId : true;
    case "request.transition":
    case "request.note.internal":
    case "request.view.internal":
      if (!req || actor.role === "guest") return false;
      if (MANAGERS.includes(actor.role)) return true;
      return inDept;
    case "request.assign":
      if (!req) return false;
      if (MANAGERS.includes(actor.role)) return true;
      return actor.role === "department_head" && inDept;
    case "analytics.view":
      return MANAGERS.includes(actor.role) || actor.role === "department_head";
    case "knowledge.edit":
      return MANAGERS.includes(actor.role);
    case "hotel.settings":
      return actor.role === "hotel_admin";
    case "audit.view":
      return MANAGERS.includes(actor.role);
    case "map.requests":
      return actor.role !== "guest";
    case "tenants.manage":
      return false;
  }
}

/** Same state machine as public.transition_request(). */
export const TRANSITIONS: Record<Status, readonly Status[]> = {
  new: ["queued", "assigned", "cancelled", "escalated"],
  queued: ["assigned", "in_progress", "cancelled", "escalated"],
  assigned: ["in_progress", "queued", "on_hold", "escalated", "cancelled"],
  in_progress: ["on_hold", "completed", "escalated"],
  on_hold: ["in_progress", "escalated", "cancelled"],
  escalated: ["assigned", "in_progress", "completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export const canTransition = (from: Status, to: Status) => TRANSITIONS[from].includes(to);

/** Which app area each role lands in after login. */
export function homeFor(role: Role): string {
  switch (role) {
    case "super_admin": return "/admin";
    case "hotel_admin":
    case "hotel_manager": return "/manage";
    case "department_head":
    case "staff": return "/ops";
    case "guest": return "/stay";
  }
}
