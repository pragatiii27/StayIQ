<p align="center">
  <img src="docs/banner.svg" alt="STAYIQ — The Aurelia Grand at twilight" width="100%" />
</p>

<p align="center">
  <b>A hotel that listens, routes and remembers.</b><br/>
  <sub>Guest requests · hotel operations · management insight — one live system, wrapped around a 3D model of the building.</sub>
</p>

<p align="center">
  <a href="#5--front-desk">Check in</a> &nbsp;·&nbsp;
  <a href="#4--room-keys">Room keys</a> &nbsp;·&nbsp;
  <a href="#6--the-suites">Take the tour</a> &nbsp;·&nbsp;
  <a href="#3--back-of-house">How it works</a>
</p>

---

### ▤ &nbsp;Lift directory

You’re standing in the lobby of **The Aurelia Grand**, a fictional eight-floor hotel that STAYIQ runs end to end.
Press a floor.

| Floor | What’s up there |
|:---:|---|
| **R** | [The rooftop — the idea in one minute](#r--the-rooftop) |
| **6** | [The suites — take the tour](#6--the-suites) |
| **5** | [Front desk — check in (run it)](#5--front-desk) |
| **4** | [Room keys — demo accounts](#4--room-keys) |
| **3** | [Back of house — how a request travels](#3--back-of-house) |
| **2** | [Security office — who can see what](#2--security-office) |
| **1** | [Engineering — stack, tests, layout](#1--engineering) |
| **G** | [Lobby noticeboard — status & what’s next](#g--lobby-noticeboard) |

---

## R · The rooftop

> *“The AC in 402 is leaking.”*

Today that sentence becomes a phone call, a sticky note, a forgotten shift handover and an angry review.
In STAYIQ it becomes:

- **a ticket** for Engineering, marked *high*, with room 402 attached — in under a second;
- **a live card** on Kenji’s phone with a countdown to its target time;
- **a status** the guest can watch: *Received → On the way → Done*;
- **a data point** the general manager sees tomorrow morning, next to every other one.

Three people, three screens, one record. That’s the whole idea.

|  | Who | What they get |
|---|---|---|
| 🛎️ | **Guests** | One-tap requests, a concierge that won’t make things up, live status, a 3D hotel to explore |
| 🧹 | **Staff** | Only their department’s work, sorted by urgency, accept → done in two taps, private team notes |
| 📈 | **Managers** | Response & resolution times, on-time rate, ratings — and plain-English insights *with the numbers shown* |

---

## 6 · The suites

<p align="center"><img src="docs/screens/hero.jpg" alt="Home page: the hotel at twilight in 3D" width="100%" /></p>
<p align="center"><sub><b>The home page is a film you scroll through.</b> Drag to swing around the tower, hover a floor to light it, click to open it.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="docs/screens/hero-rooftop.jpg" alt="Rooftop infinity pool chapter" /></td>
    <td width="50%"><img src="docs/screens/hero-teams.jpg" alt="Facade with live request tags" /></td>
  </tr>
  <tr>
    <td><sub>Chapter 2 — the rooftop pool</sub></td>
    <td><sub>Chapter 3 — requests appear where they happen</sub></td>
  </tr>
</table>

<p align="center"><img src="docs/screens/phones.jpg" alt="Guest app on phones: home, one-tap requests, concierge" width="100%" /></p>
<p align="center"><sub><b>The guest app.</b> No install — it opens from a QR code. The concierge answers only from verified hotel facts, and turns requests into tickets.</sub></p>

<table>
  <tr>
    <td width="50%"><img src="docs/screens/explore.jpg" alt="Guest Explore: flying into the spa" /></td>
    <td width="50%"><img src="docs/screens/queue.jpg" alt="Staff queue for Engineering" /></td>
  </tr>
  <tr>
    <td><sub><b>Explore</b> — the camera flies into each space; book or ask from the card</sub></td>
    <td><sub><b>Staff queue</b> — urgent first, time-to-target on every row</sub></td>
  </tr>
  <tr>
    <td><img src="docs/screens/map.jpg" alt="Staff floor map with request pins" /></td>
    <td><img src="docs/screens/manager.jpg" alt="Manager overview dashboard" /></td>
  </tr>
  <tr>
    <td><sub><b>Floor map</b> — where the work is, floor by floor</sub></td>
    <td><sub><b>Manager overview</b> — every insight shows its data</sub></td>
  </tr>
</table>

---

## 5 · Front desk

You need **Node 20+**. That’s it — no database, no API keys. The demo runs entirely in your browser.

```bash
git clone https://github.com/pragatiii27/StayIQ.git
cd StayIQ
npm install
npm run serve          # builds, then serves on http://localhost:4321
```

On Windows you can just double-click **`START-STAYIQ.bat`** — it installs, builds and opens the browser for you.

<details>
<summary>Other ways to run it</summary>

```bash
npm run dev            # live-reload dev server (Turbopack) on :3000
npm run dev:webpack    # same, with webpack — use this if Turbopack stalls on Windows
```
</details>

---

## 4 · Room keys

Sign-in is a key rack — pick anyone. Each **browser tab keeps its own key**, so you can put a guest and a staff member side by side.

| Key | Who | Opens |
|---|---|---|
| 🗝️ **Meera Kapoor** | Guest · room 402 | `/stay` — requests, concierge, explore |
| 🗝️ **Daniel Okafor** | Guest · room 518 | `/stay` |
| 🗝️ **Tomas Reyes** | Housekeeping | `/ops` — housekeeping queue only |
| 🗝️ **Kenji Watanabe** | Engineering | `/ops` — engineering queue only |
| 🗝️ **Riya · Arun · Léa** | Front desk · dining · concierge | `/ops` |
| 🗝️ **Sofia Lindqvist** | General manager | `/manage`, plus every queue |

**Try this:** Meera taps *Something’s broken → “the shower is leaking”*. In another tab, Kenji sees it appear — no refresh. He accepts, adds a note, marks it done. Meera’s tab updates on its own; she rates it. Sofia’s numbers move.

**Live site:** runs on Supabase. Picking a persona signs you in anonymously (no password) and `claim_demo_persona` gives that session the persona's role, so Row Level Security decides what you see: a guest only their own requests, staff only their department, the manager everything. Changes show up in other tabs and on other devices within seconds.

**Locally without Supabase:** demo data lives in your browser. *Reset demo data* is at the bottom of the sign-in page.

To run it on your own Supabase project, set `NEXT_PUBLIC_SUPABASE_URL` and the publishable (anon) key, enable anonymous sign-ins, then run in the SQL editor: the four files in `supabase/migrations`, `supabase/live-demo-users.sql`, `supabase/seed.sql`, `supabase/live-demo-personas.sql`.

---

## 3 · Back of house

How one request travels:

```mermaid
sequenceDiagram
    autonumber
    actor G as Guest (room 402)
    participant C as Concierge
    participant R as Routing rules
    participant DB as Requests
    actor S as Engineering
    actor M as Manager
    G->>C: "The AC in my room is leaking"
    C->>R: classify
    R-->>C: maintenance · engineering · HIGH
    C->>DB: create SR-000242 (room from the stay, not the message)
    DB-->>S: appears live in the queue
    S->>DB: accept → note → done
    DB-->>G: "Kenji is on it" … "Done"
    G->>DB: rates it ★★★★★
    DB-->>M: resolution time, on-time, rating
```

**The rules that keep it honest**

- **Safety beats the model.** Words like *smoke, gas, sparks, injured* make a request urgent. Nothing else can — not a guest, not an AI.
- **The department follows the category.** A maintenance job can’t be sent to the concierge by mistake.
- **No guessing.** The concierge answers hours, prices and policies only from verified facts. If it doesn’t know, it says so and offers a person.
- **Insights need evidence.** A dashboard sentence only appears if the numbers back it, and the numbers are printed underneath.

Long-form notes live in [`docs/`](docs): architecture, database, AI design, design system and the progress log.

---

## 2 · Security office

| Who | Can see | Can change |
|---|---|---|
| Guest | their own stay’s requests — never team notes | create, cancel before work starts, rate |
| Staff | their department’s requests | accept, pause, escalate, finish, add notes |
| Department head | their department | assign within the department |
| Manager | the whole hotel | everything above |
| Another hotel | **nothing** | **nothing** |

These rules exist twice: once in the app (`src/lib/auth/permissions.ts`) and once in the database as **Postgres row-level security** (`supabase/migrations`), so a bug in one layer can’t leak data on its own. The SQL suite tests cross-hotel isolation, guests reading each other’s requests, privilege escalation and more.

---

## 1 · Engineering

**Built with** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Three.js / React Three Fiber · Zod · Supabase (Postgres + RLS) · Vitest

```text
src/app/(site)/        public site — home film, pricing, contact, sign-in
src/app/stay/          guest app
src/app/ops/           staff app — queue, floor map
src/app/manage/        manager dashboard
src/components/three/  the hotel in 3D (procedural — no models, no textures)
src/lib/routing/       request classifier + guardrails
src/lib/demo/          demo data layer (pure, tested rules + live browser store)
src/lib/analytics.ts   metrics and evidence-backed insights
supabase/              schema, RLS, request RPCs, seed, SQL tests
```

**Tests**

```bash
npm test                                   # unit: routing, permissions, workflow, concierge, analytics
npm run typecheck
PGHOST=/tmp PGPORT=5432 npm run test:db    # migrations + seed + row-level-security suite (needs Postgres 15+)
```

The whole building is drawn in code: glass and lit windows are a shader, the pool water is animated, and the interiors are furnished from the same floor data the database uses. Phones get the same scene with lighter effects; with reduced motion or no WebGL, everything falls back to a 2D plan and lists.

---

## G · Lobby noticeboard

**Open now**
- ✅ Public site with the 3D film, pricing and contact
- ✅ Guest app — requests, concierge (rules mode), tracking, ratings, 3D explore
- ✅ Staff app — department queues, notes, escalation, phone-in requests, floor map
- ✅ Manager dashboard — KPIs, trends, insights, CSV export
- ✅ Production schema with row-level security, tested

**Under renovation**
- 🔧 Email sign-in for real staff accounts (the live demo uses anonymous persona sessions)
- 🔧 Plugging an LLM into the concierge behind the existing guardrails
- 🔧 Committing the browser end-to-end flow as Playwright tests

<sub>The Aurelia Grand, its guests and its staff are fictional. Any resemblance to a real hotel that answers the phone on the first ring is purely aspirational.</sub>
