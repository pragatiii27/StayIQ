# STAYIQ — Architecture

## 1. Product architecture

One app, five surfaces, one database, one auth system.

```
                 ┌──────────────────────── Next.js app (Vercel) ────────────────────────┐
  Visitors  ───► │ (marketing)   /, /platform, /pricing …                               │
  Guests    ───► │ (guest)       /stay/*   dashboard · concierge · requests · explore   │
  Staff     ───► │ (staff)       /ops/*    queue · departments · map · request detail   │
  Managers  ───► │ (manage)      /manage/* analytics · insights · reports               │
  SuperAdmin───► │ (admin)       /admin/*  tenants · subscriptions · audit              │
                 │                                                                      │
                 │  Route Handlers /api/*  ──►  Service layer (lib/services)            │
                 │                              ├─ requests · stays · analytics         │
                 │                              ├─ routing engine (rules + AI)          │
                 │                              └─ AI orchestrator (tools, RAG)         │
                 └──────────────┬──────────────────────────────┬────────────────────────┘
                                │                              │
                   Supabase (Postgres + RLS,          LLM provider via Vercel AI SDK
                   Auth, Realtime, Storage)           (Anthropic / OpenAI / Gemini)
```

How the four pillars connect — one request's life:

```
Guest message ─► AI orchestrator ─► routing engine ─► service_requests row
                                                          │  (Realtime)
                     staff queue ◄────────────────────────┤
                     guest tracker ◄──────────────────────┤
                     3D map marker ◄──────────────────────┤
                     analytics views ◄── request_status_history
```

## 2. Application architecture

```
src/
  app/
    (marketing)/          public pages, cinematic layout
    (auth)/login, register
    (guest)/stay/…        guest portal (light theme)
    (staff)/ops/…         staff platform (dark, dense)
    (manage)/manage/…     management intelligence
    (admin)/admin/…       super-admin
    api/                  route handlers (thin: auth → zod → service)
  components/
    ui/                   shadcn primitives
    brand/                nav pill, wordmark, editorial type
    marketing/            hero, sections
    three/                R3F scenes (dynamic import only)
    ops/, guest/, charts/
  lib/
    auth/                 session, role guards, permission matrix
    db/                   supabase clients (server, browser, service-role)
    domain/               zod schemas + types (single source of truth)
    routing/              deterministic classifier + priority rules
    ai/                   provider registry, orchestrator, tools, prompts
    analytics/            metric queries + insight builder
    realtime/             channel helpers
  proxy.ts                session refresh + coarse route guard (Next 16 name)
supabase/
  migrations/             SQL schema + RLS
  seed/                   Aurelia Grand seed (script, env-driven passwords)
tests/
  unit/ (Vitest)  e2e/ (Playwright)
```

Rules:
- Route handlers never contain business logic. They do: authenticate → validate (zod) → call service → return.
- Services take a `ctx` (`userId`, `hotelId`, `role`, `departmentIds`) and use the **user's** Supabase client, so RLS applies. The service-role client is only used in seed scripts and the audit writer.
- Every write that changes a request also writes `request_status_history` and `audit_logs` in one RPC (Postgres function) so they can't drift.

## 3. User roles and permission matrix

| Capability | Super Admin | Hotel Admin | Manager | Dept Head | Staff | Guest |
|---|---|---|---|---|---|---|
| Manage tenants / subscriptions | ✅ | — | — | — | — | — |
| Hotel settings, departments, staff accounts | ✅ | ✅ own hotel | — | — | — | — |
| Edit knowledge base, services, amenities | ✅ | ✅ | ✅ | — | — | — |
| View all requests in hotel | ✅ | ✅ | ✅ | own dept | own dept | own stay only |
| Assign requests | ✅ | ✅ | ✅ | own dept | self-accept | — |
| Update status / add internal note | ✅ | ✅ | ✅ | own dept | assigned / own dept | — |
| Escalate | ✅ | ✅ | ✅ | ✅ | ✅ | via concierge |
| Create request | — | ✅ | ✅ | ✅ | ✅ (on behalf) | ✅ own active stay |
| See internal notes | ✅ | ✅ | ✅ | ✅ | ✅ | ❌ never |
| Analytics & AI insights | ✅ | ✅ | ✅ | own dept | — | — |
| Audit log | ✅ | ✅ own hotel | read | — | — | — |
| 3D map: request markers | ✅ | ✅ | ✅ | own dept | own dept | ❌ (facilities only) |

Enforced twice: `lib/auth/permissions.ts` (server checks, unit-tested) and RLS policies (database). A guest's access is tied to a `guest_stays` row that is `active` — after checkout they can read history but not create requests.

## 4. Route structure (as built, v2)

**Site** `/` · `/pricing` · `/contact` · `/login`
**Guest** `/stay` · `/stay/concierge` · `/stay/requests` · `/stay/hotel`
**Staff** `/ops` (queue + detail via `?r=`) · `/ops/map`
**Manager** `/manage` (managers also use `/ops` and `/ops/map` across all departments)

Merged or dropped in v2 to avoid repetition: separate Platform / Guest Experience / Operations / AI / Analytics / Solutions / About pages (now sections of `/`), register (accounts are created by the hotel), super-admin area (single-hotel demo). API routes arrive with Supabase in Phase 4.

## 5. 3D component architecture

```
components/three/
  HotelMapCanvas.tsx     <Canvas> wrapper, dynamic(ssr:false), WebGL detect → fallback
  HotelModel.tsx         builds floors from data (no GLB needed)
  Floor.tsx              slab + room tiles + amenity blocks for one floor
  RoomTile.tsx           instanced boxes, hover/selected states
  Marker.tsx             pin + Drei <Html> card, status colour
  FloorRail.tsx          DOM rail (ref 05), keyboard accessible
  CameraRig.tsx          eases between presets (overview / floor / location)
  PlanView.tsx           SVG floor plan — 2D mode + no-WebGL fallback
  useMapStore.ts         zustand-free tiny store (useSyncExternalStore)
```

- Geometry is generated from DB rows (`floors.level`, `rooms.grid_x/grid_y`, `hotel_amenities.floor_id`). Adding a floor = inserting rows.
- Rooms use `InstancedMesh` → one draw call per floor.
- Cutaway: floors above the selected one tween `y += 3` and `opacity → 0.08`.
- Camera: OrbitControls with clamped polar angle and zoom, plus scripted dolly via `CameraRig`.
- Performance budget: < 150 KB JS for the 3D chunk (gz, excluding three), < 60 draw calls, `dpr={[1, 1.75]}`, `frameloop="demand"`.
- Mobile: same scene, lower dpr, no shadows. No large assets exist to download.
- No WebGL or reduced-motion → `PlanView` with identical interactions.

## 6. Deployment architecture

```
GitHub ──push──► Vercel (preview per PR, prod on main)
                   ├─ Node runtime route handlers (AI chat: streaming, maxDuration 60)
                   └─ env: SUPABASE_URL, ANON_KEY, SERVICE_ROLE_KEY (server only),
                          AI_PROVIDER, *_API_KEY (optional)
Supabase project
   ├─ Postgres + migrations (supabase db push)
   ├─ Auth (email/password; magic link optional)
   ├─ Realtime (postgres_changes on service_requests, notifications)
   └─ Storage (hotel imagery)
```

- DB access from Vercel goes through Supabase's HTTP API (PostgREST), so no connection-pool exhaustion from serverless.
- No AI key → concierge runs in **rules mode** (deterministic routing + FAQ lookup) and the UI shows a "Demo mode: AI provider not configured" badge.

## 7. Technical risks and missing requirements

| # | Risk / gap | Plan |
|---|---|---|
| 1 | **Imagery.** The look depends on photoreal hotel renders we don't have. | Procedural WebGL hero now; licensed stock or commissioned renders later. Flagged as open. |
| 2 | Scope is very large for one build. | Ship a vertical slice first (guest request → staff → analytics with real Realtime), then widen. |
| 3 | RLS mistakes are silent leaks. | SQL policy tests run against a local Supabase in CI (pgTAP-style checks via `supabase test db`). |
| 4 | LLM hallucinating hours/prices. | Tools return facts; the model may only state facts present in tool results; unknown → "I'll check with the team" + handoff. |
| 5 | Prompt injection creating requests for other rooms. | `createServiceRequest` ignores any room/guest the model passes; it uses the session's stay. |
| 6 | Vercel function limits on streaming chat. | Node runtime, `maxDuration`, 20s LLM timeout, fallback reply. |
| 7 | 3D on low-end phones. | Demand frameloop, instancing, plan-view fallback, no heavy assets. |
| 8 | Rate limiting needs shared state on serverless. | Postgres-backed token bucket table (no extra service). Upstash optional. |
| 9 | Next.js 16 renamed `middleware` → `proxy`. | Follow the bundled docs in `node_modules/next/dist/docs`. |

**Open questions (defaults assumed for now):**
- Currency/locale for the demo hotel → assumed INR-free, USD display, English.
- Are pricing tiers real? → assumed illustrative, marked "example pricing".
- Payments for room service? → out of scope; orders are requests, billed to room.
- SLA targets per department → assumed defaults (urgent 15 min, high 30, normal 60, low 240), editable per hotel.

## 8. Development milestones

| Phase | Deliverable | Done when |
|---|---|---|
| 1 | Blueprint + docs | This set of docs ✅ |
| 2 | Visual foundation | Tokens, fonts, nav pill, cinematic hero, home sections, Lighthouse ≥ 90 perf on home |
| 3 | 3D map | Floors from data, markers, floor rail, cutaway, plan fallback |
| 4 | App foundation | Supabase auth, migrations applied, RLS tests green, role guards |
| 5 | Guest | Dashboard, concierge (rules + AI), requests, explore, journey, feedback |
| 6 | Staff | Queue, departments, assign/status/notes/escalate, Realtime |
| 7 | Management | Analytics views, filters, CSV export, grounded insights |
| 8 | Quality | Vitest + Playwright suites, a11y pass, security review |
| 9 | Deploy | Vercel + Supabase prod, checklist, live smoke test |
