# STAYIQ — Database Schema

Source of truth: `supabase/migrations/`. This file explains it.

- **Tenant key:** every tenant row has `hotel_id`. Child tables use **composite foreign keys** `(hotel_id, parent_id)`, so a row can't point at another hotel's room, stay or department even if code has a bug.
- **Writes to requests** only happen through RPCs (`create_guest_request`, `transition_request`, `assign_request`). There is no INSERT/UPDATE policy on `service_requests`, so a direct write is denied.
- **History** (`request_status_history`) and **audit** (`audit_logs`) are written inside the same RPC transaction.
- Added beyond the brief: `floors` (needed for the 3D map and floor rail) and `rate_limits` (serverless rate limiting).

## ER diagram

```mermaid
erDiagram
  hotels ||--o{ subscriptions : has
  hotels ||--o{ departments : has
  hotels ||--o{ staff_profiles : employs
  hotels ||--o{ floors : has
  floors ||--o{ rooms : contains
  floors ||--o{ hotel_amenities : contains
  hotels ||--o{ hotel_services : offers
  departments ||--o{ hotel_services : fulfils
  hotel_amenities ||--o{ hotel_services : "hosted at"
  hotels ||--o{ hotel_knowledge : "verified facts"
  users ||--o{ staff_profiles : "works as"
  roles ||--o{ staff_profiles : "role"
  departments ||--o{ staff_profiles : "member of"
  users ||--o| guests : "signs in as"
  hotels ||--o{ guests : has
  guests ||--o{ guest_stays : books
  rooms ||--o{ guest_stays : "assigned"
  guest_stays ||--o{ service_requests : raises
  rooms ||--o{ service_requests : "located in"
  departments ||--o{ service_requests : "routed to"
  hotel_services ||--o{ service_requests : "for"
  service_requests ||--o{ request_assignments : "assigned via"
  staff_profiles ||--o{ request_assignments : handles
  service_requests ||--o{ request_status_history : "timeline"
  users ||--o{ conversations : starts
  guest_stays ||--o{ conversations : "during"
  conversations ||--o{ messages : contains
  messages }o--o| service_requests : "created"
  users ||--o{ notifications : receives
  service_requests ||--o{ notifications : about
  guest_stays ||--o{ feedback : gives
  service_requests ||--o| feedback : "rated"
  hotels ||--o{ audit_logs : records
```

## Tables at a glance

| Table | Purpose | Notable constraints |
|---|---|---|
| hotels | Tenant | `slug` unique, check-in/out times |
| subscriptions | SaaS plan per hotel | one live subscription per hotel (partial unique index) |
| roles | Role lookup + rank | enum key |
| users | Mirror of `auth.users` | created by trigger on signup; `is_super_admin` can't be self-set |
| departments | Housekeeping, engineering… | `(hotel_id, slug)` unique, per-priority SLA minutes |
| staff_profiles | User's role in a hotel | dept required for head/staff |
| floors, rooms | Property + 3D grid coords | `(hotel_id, number)` unique |
| hotel_amenities | Pool, spa, restaurants… | opening hours JSON, map footprint, guest visibility |
| hotel_services | Requestable services | price `null` = complimentary/not priced |
| hotel_knowledge | Verified facts for RAG | generated `tsvector` + trigram index, `is_published`, `verified_by` |
| guests, guest_stays | Who is staying where | `check_out > check_in`, unique confirmation code |
| service_requests | Core workflow | `ref` like `SR-000241`, `routing` JSON keeps AI vs rules provenance, `sla_due_at` |
| request_assignments | Who has it | one current assignment per request |
| request_status_history | Timeline | `is_internal` notes never visible to guests |
| conversations, messages | Concierge chat | message stores intent, tool payload, tokens, linked request |
| notifications | Guest/staff alerts | partial index on unread |
| feedback | Ratings | 1–5, one per (stay, request) |
| audit_logs | Who did what | actor kind `user` / `ai` / `system`, append-only |
| rate_limits | Token bucket | written only by SECURITY DEFINER fn |

View `request_facts` (security_invoker) feeds analytics, so RLS still applies to it.

## Verified locally

`supabase/tests/run_local.sh` builds a throwaway Postgres 16 DB with a small auth stub, applies all migrations + seed, and runs `rls_test.sql` (14 checks). Last run: **all 14 passed**. See IMPLEMENTATION_PROGRESS.md.
