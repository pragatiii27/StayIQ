"use client";

/**
 * Live mode: when NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are set, the demo store keeps its
 * pure rules (model.ts) for instant feedback but commits every change through the Supabase RPCs and reads back
 * what Row Level Security lets this persona see. Visitors sign in anonymously and claim a demo persona: no passwords.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { DemoState, Req } from "./model";
import type { Person } from "./people";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
// Vercel's Supabase integration sets the publishable key; older setups use the anon key.
const KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const LIVE = !!URL && !!KEY && !URL.includes("YOUR-PROJECT");

let client: SupabaseClient | null = null;
export function db(): SupabaseClient {
  if (!client) {
    client = createClient(URL!, KEY!, {
      // per tab, so a guest tab and a staff tab can sit side by side as different people
      auth: { storage: typeof window !== "undefined" ? window.sessionStorage : undefined, storageKey: "stayiq.live.auth", persistSession: true },
    });
  }
  return client;
}

const friendly = (m: string) =>
  m.includes("RATE_LIMITED") ? "Too many actions in a row. Wait a few seconds and try again."
  : m.includes("TOO_LATE_TO_CANCEL") ? "This request is already being handled, so it can't be cancelled."
  : m.includes("BAD_TRANSITION") ? "That step isn't allowed from the request's current status."
  : m.includes("NOT_FOUND") || m.includes("FORBIDDEN") ? "You don't have access to that request."
  : m.includes("NO_ACTIVE_STAY") ? "Your stay isn't active."
  : m;

async function rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().rpc(fn, args);
  if (error) throw new Error(friendly(error.message));
  return data as T;
}

/** Make sure this tab has an anonymous session and is acting as `personId`. */
export async function claim(personId: string) {
  const { data } = await db().auth.getSession();
  if (!data.session) {
    const { error } = await db().auth.signInAnonymously();
    if (error) throw new Error(error.message);
  }
  await rpc("claim_demo_persona", { p_persona: personId });
}

export async function hasSession() {
  const { data } = await db().auth.getSession();
  return !!data.session;
}

export async function leave() { await db().auth.signOut(); }

export async function nextRef(): Promise<number> { return Number(await rpc("demo_next_ref")) || 0; }

export async function snapshot(): Promise<Req[]> {
  const rows = await rpc<Req[]>("demo_snapshot");
  // nulls from SQL become undefined, the way the local model writes them
  return rows.map((r) => {
    const o = r as unknown as Record<string, unknown>;
    for (const k of Object.keys(o)) if (o[k] === null) delete o[k];
    r.history = r.history.map((h) => { const e = h as unknown as Record<string, unknown>; for (const k of Object.keys(e)) if (e[k] === null) delete e[k]; return h; });
    if (r.rating && r.rating.comment == null) delete r.rating.comment;
    return r;
  });
}

const routing = (r: Req) => ({
  routed_by: r.routedBy, notes: r.routingNotes,
  ...(r.priority === "urgent" ? { urgent_rule: r.routingNotes.find((n) => n.startsWith("Safety rule")) ?? "" } : {}),
});

/**
 * Work out what a local model operation changed and send each change to the database.
 * Returns local id → database id for newly created requests (chat messages link to them).
 */
export async function commit(before: DemoState, after: DemoState, actor: Person | null): Promise<Record<string, string>> {
  const ids: Record<string, string> = {};
  const old = new Map(before.requests.map((r) => [r.id, r]));
  for (const r of after.requests) {
    const prev = old.get(r.id);
    if (!prev) {
      if (r.source === "staff") {
        const row = await rpc<{ id: string }>("create_staff_request", {
          p_room: r.room ?? null, p_location: r.location ?? null, p_category: r.category, p_priority: r.priority,
          p_department_slug: r.department, p_title: r.title, p_description: r.description, p_routing: routing(r),
        });
        ids[r.id] = row.id;
      } else {
        const row = await rpc<{ id: string }>("create_guest_request", {
          p_category: r.category, p_priority: r.priority, p_department_slug: r.department, p_title: r.title,
          p_description: r.description, p_source: r.source === "concierge" ? "ai_concierge" : "guest_portal", p_routing: routing(r),
        });
        ids[r.id] = row.id;
      }
      continue;
    }
    if (prev === r) continue;
    const added = r.history.slice(prev.history.length);
    if (r.status !== prev.status) {
      const last = added[added.length - 1];
      if (actor?.role === "guest" && r.status === "cancelled") await rpc("guest_cancel_request", { p_request: r.id });
      else await rpc("transition_request", { p_request: r.id, p_to: r.status, p_note: last?.note ?? null, p_internal: last?.internal ?? false });
    } else {
      for (const h of added) if (h.note) await rpc("add_request_note", { p_request: r.id, p_note: h.note, p_internal: h.internal });
    }
    if (r.rating && !prev.rating) await rpc("rate_request", { p_request: r.id, p_score: r.rating.score, p_comment: r.rating.comment ?? null });
  }
  return ids;
}

/** Call `onChange` (debounced) when requests change for anyone; Realtime applies RLS. */
export function watch(onChange: () => void) {
  let t: ReturnType<typeof setTimeout> | null = null;
  const kick = () => { if (t) clearTimeout(t); t = setTimeout(onChange, 300); };
  const ch = db().channel("stayiq-requests")
    .on("postgres_changes", { event: "*", schema: "public", table: "service_requests" }, kick)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "request_status_history" }, kick)
    .subscribe();
  // safety net when Realtime is blocked or a socket drops: check every few seconds while the tab is visible
  const poll = setInterval(() => { if (document.visibilityState === "visible") onChange(); }, 5_000);
  return () => { clearInterval(poll); db().removeChannel(ch); };
}
