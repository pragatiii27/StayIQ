"use client";

/**
 * Demo-mode store: data lives in this browser (localStorage) and syncs live across tabs
 * (BroadcastChannel). Open the guest app and the staff app side by side to see real-time updates.
 * With Supabase configured, the same actions map to the RPCs in supabase/migrations + Realtime.
 */
import { useSyncExternalStore } from "react";
import { personById, type Person } from "./people";
import { createSeedState, type DemoState } from "./model";

const KEY = "stayiq.demo.v2";
const SESSION_KEY = "stayiq.session";

let state: DemoState | null = null;
let session: string | null = null;
let loaded = false;
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function emit() { for (const l of listeners) l(); }

/** Re-read data (and this tab's session) from storage. */
function read() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as DemoState) : null;
    state = parsed?.version === 2 ? parsed : createSeedState(Date.now());
    if (!parsed) localStorage.setItem(KEY, JSON.stringify(state));
    session = sessionStorage.getItem(SESSION_KEY);   // per tab, so guest + staff can sit side by side
  } catch {
    state ??= createSeedState(Date.now());
  }
}

/** One-time setup: first read + cross-tab listeners. */
function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  read();
  try {
    channel = new BroadcastChannel("stayiq");
    channel.onmessage = () => { read(); emit(); };
  } catch { /* old browsers: the storage event below still syncs */ }
  window.addEventListener("storage", (e) => { if (e.key === KEY) { read(); emit(); } });
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full or blocked */ }
  channel?.postMessage("changed");
  emit();
}

function subscribe(fn: () => void) {
  load();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getState(): DemoState | null { load(); return state; }

/** Run an operation from model.ts. Throws DemoError messages for the UI to show. */
export function act(fn: (s: DemoState, now: number) => DemoState) {
  load();
  if (!state) return;
  state = fn(state, Date.now());
  save();
}

export function resetDemo() {
  state = createSeedState(Date.now());
  save();
}

export function useDemo(): DemoState | null {
  return useSyncExternalStore(subscribe, () => getState(), () => null);
}

// ───────── demo sign-in (replaced by Supabase Auth in production) ─────────
export function signIn(personId: string) {
  session = personId;
  try { sessionStorage.setItem(SESSION_KEY, personId); } catch {}
  emit();
}
export function signOut() {
  session = null;
  try { sessionStorage.removeItem(SESSION_KEY); } catch {}
  emit();
}

type SessionSnap = { ready: boolean; user: Person | null };
let snap: SessionSnap = { ready: false, user: null };
const SERVER_SNAP: SessionSnap = { ready: false, user: null };
function sessionSnapshot(): SessionSnap {
  load();
  const user = personById(session) ?? null;
  if (!snap.ready || snap.user !== user) snap = { ready: true, user };
  return snap;
}
export function useSession(): SessionSnap {
  return useSyncExternalStore(subscribe, sessionSnapshot, () => SERVER_SNAP);
}

/** Re-render every `ms` so "5 min ago" and SLA timers stay current. */
let clockListeners = new Set<() => void>();
let clockTimer: ReturnType<typeof setInterval> | null = null;
let clockNow = 0;
export function useNow(): number {
  return useSyncExternalStore(
    (fn) => {
      clockListeners.add(fn);
      if (!clockTimer) clockTimer = setInterval(() => { clockNow = Date.now(); for (const l of clockListeners) l(); }, 30_000);
      return () => { clockListeners.delete(fn); if (!clockListeners.size && clockTimer) { clearInterval(clockTimer); clockTimer = null; clockListeners = new Set(); } };
    },
    () => clockNow || (clockNow = Date.now()),
    () => 0,
  );
}
