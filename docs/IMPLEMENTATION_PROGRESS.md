# STAYIQ — Implementation Progress

Last updated: 2026-12-14 (v3.1 — cinematic 3D home hero)

## v3.1: cinematic home hero

`components/site/Hero3D.tsx` + `components/three/HeroScene.tsx`. A pinned, scroll-driven 3D film of the hotel at twilight in the brand palette (forest + brass):
wide shot → rooftop infinity pool → facade with live request tags → floors lift to show rooms → pull back with CTA.
Reflective harbour, light fins + crown, drifting gold motes, stars, a giant 3D "Aurelia" behind the tower (ref 01 layered type).
Interactive: mouse parallax, drag to swing around the tower, hover a floor to light it, click to open it. Chapter rail (ref 05), progress line,
floating glass-pill header over the hero. Phones: building top, words bottom; reflections off, glow kept. Reduced motion: one still, interactive frame.

## v3: immersive 3D, where it helps (from the reference videos)

One shared procedural model, `components/three/HotelScene.tsx` + `Interiors.tsx`, built from the same floor data as the database:
glass facade with lit windows (shader), slabs with brass trim, animated rooftop pool, entrance canopy, gardens, surrounding city,
furnished interiors (restaurant tables + pendants, bar, spa beds + plunge pool, gym, lobby, meeting room, guest rooms with beds and lamps).
Dusk mood (bloom, vignette) for guests and the public site; day mood for staff clarity. No downloads — everything is drawn in code.

| Where | Reference | What it does |
|---|---|---|
| Home hero | 01 + 05 | Full-screen hotel at dusk, fly-in, slow orbit, drag to turn, **floor rail** → floors above lift away, caption with what's on that floor |
| Guest `/stay/hotel` | 02 + 03 | Full-bleed scene, big destination title, **circle selectors**, camera flies into each space, floating card with hours + real action (book / ask / request), "Next →", ←/→ keys |
| Staff `/ops/map` | 04 | Architectural model, room status colours, **floating request tags** (urgent/high), anchored request cards that open the queue |

Low-power devices (phones, ≤4 cores, data saver) keep the furniture but skip bloom and shadows. No WebGL or reduced motion → 2D plan / list.

## v2: what changed and why

The cinematic dark site was replaced. Feedback: too much decoration, not a full product. v2 is a complete, working product for the two people who matter — **the hotel guest** and **the hotel staff** — plus the manager.

Removed: 3D night-city hero, scroll animations (GSAP/Lenis), glow effects, marketing filler sections, the separate Platform/AI/Analytics/Solutions/About pages (they repeated the home page).

### Pages (12 routes)

| Area | Route | What it's for |
|---|---|---|
| Site | `/` | What STAYIQ does, for guests and teams, with real screen previews |
| | `/pricing` · `/contact` | Plans + FAQ · demo request form (validated) |
| | `/login` | Pick a demo account (guest, 5 departments, manager) |
| Guest | `/stay` | Stay card, 6 one-tap requests, live request status, what's open today |
| | `/stay/concierge` | Chat: answers from verified facts only, creates routed requests, hands off when unsure |
| | `/stay/requests` | All requests with live timeline, cancel (before work starts), 1–5 star rating |
| | `/stay/hotel` | Floor map (3D or plan) + places & hours |
| Staff | `/ops` | Department queue sorted by urgency + time-to-target, Accept/Done in one tap, details, notes (team-only by default), pause/escalate, log phone requests |
| | `/ops/map` | Where open requests are, by floor |
| Manager | `/manage` | Live strip, 6 KPIs vs previous period, requests/day chart (+table), data-backed "what changed", department table, most requested, CSV export |

### Demo mode (works with zero setup)

Data lives in the browser (`lib/demo/store.ts`) and **syncs live between tabs** (BroadcastChannel). Sign-in is per tab, so a guest and a staff member can sit side by side. All rules live in pure, tested functions (`lib/demo/model.ts`) that mirror the database RPCs and RLS — the Supabase swap replaces the store, not the screens.

## Verified (actually run)

| Check | Result |
|---|---|
| Unit tests (`npm test`) | **46 / 46** — routing, permissions, demo model, concierge, analytics |
| DB migrations + RLS (`npm run test:db`) | **14 / 14** |
| Typecheck · lint · production build | ✅ all clean, 12 static routes |
| End-to-end in a real browser (2 tabs) | **13 / 13**: guest request → concierge answers/creates/refuses to guess → engineering sees it, housekeeping work hidden → **live arrival in the staff tab without refresh** → accept, notes, done → guest sees public note but **not** the team note → rating → manager dashboard → role guard → per-tab sessions |
| Visual check | desktop + phone screenshots of every area |

Bugs found by these checks and fixed: a "show to guest" toggle that stayed on and leaked the next team note to the guest; a sync listener that multiplied on every update; a shared session that signed the guest out when staff signed in in another tab; notes labelled as status changes.

## Next

1. **Phase 4 — Supabase:** real sign-in, replace `lib/demo/store.ts` with Supabase calls to the existing RPCs, Realtime channels instead of BroadcastChannel.
2. **AI provider:** plug an LLM into the concierge behind `decideRouting` (keys optional; basic mode stays as fallback).
3. Playwright tests committed to `tests/e2e` (the flow above currently runs as a script).
4. Super-admin (multi-hotel) area — left out of v2 on purpose; one hotel doesn't need it.

## Known limits

- Demo data is per browser. Use "Reset demo data" on the sign-in page to start fresh.
- Contact form validates but isn't connected to an inbox (it says so).
- 3D map verified with a software renderer; reduced-motion users and devices without WebGL get the 2D plan automatically.
