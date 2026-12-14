# STAYIQ — Deployment

Status: **not deployed yet.** These are the steps; they'll be verified live in Phase 9.

## 1. Supabase

1. Create a project at supabase.com. Note the URL, anon key and service-role key.
2. Install CLI: `npm i -g supabase` → `supabase login` → `supabase link --project-ref <ref>`.
3. Apply schema: `supabase db push` (runs `supabase/migrations/*`).
4. Create demo users (passwords from env, never in the repo):
   `DEMO_PASSWORD='<12+ chars>' node scripts/seed-demo-users.mjs`  *(Phase 4)*
5. Load demo data: run `supabase/seed.sql` in the SQL editor (or `psql "$DB_URL" -f supabase/seed.sql`).
6. Auth → URL configuration: set Site URL to your Vercel domain.
7. Realtime is enabled for `service_requests`, `request_status_history`, `notifications` by the migration.

Local DB tests without Supabase: `PGHOST=/tmp PGPORT=5544 npm run test:db` (needs a local Postgres 15+).

## 2. GitHub

```
git init && git add . && git commit -m "STAYIQ: phase 1"
gh repo create stayiq --private --source . --push
```
`.env*` is git-ignored except `.env.example`.

## 3. Vercel

1. Import the GitHub repo. Framework: Next.js (auto).
2. Env vars (Production + Preview) — see `.env.example`.
3. Deploy. Preview deploys per PR, production on `main`.

## 4. AI provider (optional)

Set `AI_PROVIDER` and the matching key. Without it, the concierge runs in rules mode and shows a badge. Nothing breaks.

## Production checklist

- [ ] `SUPABASE_SERVICE_ROLE_KEY` set only in Vercel server env (no `NEXT_PUBLIC_`)
- [ ] RLS test suite green against a staging DB
- [ ] Demo accounts disabled or passwords rotated on any public deploy
- [ ] Auth email templates + SMTP configured
- [ ] Rate limits tuned (`take_rate_token` capacity)
- [ ] `AI_MONTHLY_TOKEN_LIMIT` set
- [ ] Lighthouse: home perf ≥ 90, a11y ≥ 95
- [ ] Error monitoring (Vercel logs / Sentry optional)
- [ ] Backups (Supabase PITR on paid plan)
