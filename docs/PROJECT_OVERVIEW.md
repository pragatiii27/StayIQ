# STAYIQ — Project Overview

**Intelligence behind every stay.** A multi-tenant hospitality platform where guest experience, hotel operations, AI automation and management intelligence share one database, one auth system and one request workflow. Demo hotel: **THE AURELIA GRAND** (fictional).

## Read in this order

1. `REFERENCE_ANALYSIS.md` — what the 5 reference videos do and how each maps into STAYIQ
2. `ARCHITECTURE.md` — product + app architecture, permission matrix, routes, 3D, deployment, risks, milestones
3. `DATABASE_SCHEMA.md` — ER diagram, tenancy model, RLS approach
4. `AI_ARCHITECTURE.md` — orchestration, tools, grounding, injection defences, insights
5. `DESIGN_SYSTEM.md` — palette, type, motion, components
6. `DEPLOYMENT.md` — Supabase / GitHub / Vercel steps + checklist
7. `IMPLEMENTATION_PROGRESS.md` — what's done, what's verified, what's next

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · shadcn/ui · Three.js + R3F + Drei · GSAP · Framer Motion · Lenis · Supabase (Postgres, Auth, Realtime, RLS) · Vercel AI SDK · Zod · Vitest · Playwright.

## Demo accounts (created by seed script, password from `DEMO_PASSWORD` env)

| Role | Email |
|---|---|
| Super Admin | super@stayiq.demo |
| Hotel Admin | admin@aurelia.demo |
| Hotel Manager | manager@aurelia.demo |
| Department Head (Housekeeping) | hk.head@aurelia.demo |
| Staff (Housekeeping) | hk.staff@aurelia.demo |
| Staff (Engineering) | eng.staff@aurelia.demo |
| Guest, room 402 | guest@aurelia.demo |
| Guest, room 518 | guest2@aurelia.demo |
| Admin of a 2nd hotel (isolation tests) | admin@harbourview.demo |
