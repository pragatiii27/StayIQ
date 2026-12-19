"use client";

/**
 * Demo-mode store: data lives in this browser (localStorage) and syncs live across tabs
 * (BroadcastChannel). Open the guest app and the staff app side by side to see real-time updates.
 * With Supabase configured, the same actions map to the RPCs in supabase/migrations + Realtime.
 */
import { useSyncExternalStore } from "react";
import { personById, type Person } from "./people";
import { createSeedState, type DemoState } from "./model";
import { LIVE, claim, commit, hasSession, leave, nextRef, snapshot, watch } from "./live";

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
  const mine = state?.requests;   // live mode: each tab keeps its own persona's view
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as DemoState) : null;
    state = parsed?.version === 2 ? parsed : createSeedState(Date.now());
    if (!parsed) localStorage.setItem(KEY, JSON.stringify(state));
    session = sessionStorage.getItem(SESSION_KEY);   // per tab, so guest + staff can sit side by side
    if (LIVE && mine && state) state = { ...state, requests: mine };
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
  if (LIVE) {
    if (state) state = { ...state, requests: [] };   // live data comes from Supabase, never from this browser
    // after a reload: keep this tab's persona if its anonymous session survived; a fresh sign-in is still claiming
    if (session && !claiming) hasSession().then((ok) => { if (ok) refresh(); else if (!claiming) signOut(); });
    watch(() => { if (session) refresh(); });
  }
}

// ───────── live mode (Supabase) ─────────
let refreshing: Promise<void> | null = null;
let claiming: Promise<unknown> | null = null;
function refresh(): Promise<void> {
  refreshing ??= Promise.all([snapshot(), nextRef()]).then(([requests, next]) => {
    const top = requests.reduce((m, r) => Math.max(m, Number(r.ref.replace(/\D/g, "")) || 0), 0);
    if (state) state = { ...state, requests, seq: Math.max(next, top + 1) };
    emit();
  }).catch((e) => toast((e as Error).message)).finally(() => { refreshing = null; });
  return refreshing;
}

function toast(msg: string) {
  if (typeof document === "undefined") return;
  const el = document.createElement("div");
  el.setAttribute("role", "alert");
  el.textContent = msg;
  el.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;max-width:90vw;padding:10px 16px;border-radius:12px;background:#1f2a24;color:#fff;font:500 14px/1.4 system-ui;box-shadow:0 8px 30px #0005";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 4500);
}

/** Live data, so the UI can show a "Live data" badge. */
export const isLive = () => LIVE;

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
  const before = state;
  state = fn(state, Date.now());
  save();
  if (LIVE) {
    const actor = personById(session) ?? null;
    commit(before, state, actor)
      .then((ids) => {
        // chat messages point at the request they created; swap the temporary id for the database id
        if (state && Object.keys(ids).length) {
          const chats = Object.fromEntries(Object.entries(state.chats).map(([k, list]) =>
            [k, list.map((m) => (m.requestId && ids[m.requestId] ? { ...m, requestId: ids[m.requestId] } : m))]));
          state = { ...state, chats };
          save();
        }
      })
      .catch((e) => toast((e as Error).message))
      .finally(() => { refresh(); });
  }
}

export function resetDemo() {
  if (LIVE) { if (state) state = { ...state, chats: {} }; save(); if (session) refresh(); return; }
  state = createSeedState(Date.now());
  save();
}

export function useDemo(): DemoState | null {
  return useSyncExternalStore(subscribe, () => getState(), () => null);
}

// ───────── demo sign-in (replaced by Supabase Auth in production) ─────────
export function signIn(personId: string) {
  if (LIVE) claiming = claim(personId);   // start before anything else can check the session
  load();
  session = personId;
  try { sessionStorage.setItem(SESSION_KEY, personId); } catch {}
  if (LIVE && state) state = { ...state, requests: [] };
  emit();
  if (LIVE && claiming) claiming.then(refresh).catch((e) => { toast((e as Error).message); signOut(); }).finally(() => { claiming = null; });
}
export function signOut() {
  session = null;
  try { sessionStorage.removeItem(SESSION_KEY); } catch {}
  if (LIVE) { if (state) state = { ...state, requests: [] }; leave().catch(() => {}); }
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
