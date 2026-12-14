-- STAYIQ core schema
-- Multi-tenant: every tenant-owned row carries hotel_id.
-- Auth: public.users.id = auth.users.id.

create extension if not exists pgcrypto;
create extension if not exists pg_trgm;

-- ───────────────────────── enums ─────────────────────────
create type app_role as enum ('super_admin','hotel_admin','hotel_manager','department_head','staff','guest');
create type request_status as enum ('new','queued','assigned','in_progress','on_hold','completed','cancelled','escalated');
create type request_priority as enum ('low','normal','high','urgent');
create type request_category as enum ('housekeeping','maintenance','room_service','laundry','concierge','transportation','front_desk','other');
create type stay_status as enum ('reserved','active','checked_out','cancelled');
create type request_source as enum ('guest_portal','ai_concierge','staff','phone','system');
create type message_role as enum ('user','assistant','tool','staff','system');

-- ───────────────────────── helpers ─────────────────────────
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ───────────────────────── tenancy ─────────────────────────
create table hotels (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name          text not null,
  timezone      text not null default 'UTC',
  currency      char(3) not null default 'USD',
  address       text,
  phone         text,
  email         text,
  check_in_time  time not null default '15:00',
  check_out_time time not null default '11:00',
  settings      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table subscriptions (
  id          uuid primary key default gen_random_uuid(),
  hotel_id    uuid not null references hotels(id) on delete cascade,
  plan        text not null check (plan in ('boutique','professional','enterprise','demo')),
  status      text not null check (status in ('trialing','active','past_due','cancelled')),
  seats       int  not null default 10 check (seats > 0),
  current_period_end timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create unique index subscriptions_one_live on subscriptions(hotel_id) where status in ('trialing','active','past_due');

create table roles (
  key         app_role primary key,
  label       text not null,
  rank        int  not null   -- higher = more authority inside a hotel
);

create table users (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null unique,
  full_name   text not null default '',
  avatar_url  text,
  is_super_admin boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table departments (
  id          uuid primary key default gen_random_uuid(),
  hotel_id    uuid not null references hotels(id) on delete cascade,
  slug        text not null,
  name        text not null,
  sla_minutes jsonb not null default '{"urgent":15,"high":30,"normal":60,"low":240}'::jsonb,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (hotel_id, slug),
  unique (hotel_id, id)
);

-- One row per (user, hotel). Holds the in-hotel role for all non-guest users.
create table staff_profiles (
  id            uuid primary key default gen_random_uuid(),
  hotel_id      uuid not null references hotels(id) on delete cascade,
  user_id       uuid not null references users(id) on delete cascade,
  role          app_role not null references roles(key) check (role in ('hotel_admin','hotel_manager','department_head','staff')),
  department_id uuid,
  title         text,
  is_on_shift   boolean not null default false,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (hotel_id, user_id),
  unique (hotel_id, id),
  foreign key (hotel_id, department_id) references departments(hotel_id, id) on delete set null (department_id),
  check (role not in ('department_head','staff') or department_id is not null)
);

-- ───────────────────────── property ─────────────────────────
create table floors (
  id         uuid primary key default gen_random_uuid(),
  hotel_id   uuid not null references hotels(id) on delete cascade,
  level      int  not null,            -- 0 = ground
  code       text not null,            -- 'G', '1', 'R'
  name       text not null,
  created_at timestamptz not null default now(),
  unique (hotel_id, level),
  unique (hotel_id, id)
);

create table rooms (
  id         uuid primary key default gen_random_uuid(),
  hotel_id   uuid not null references hotels(id) on delete cascade,
  floor_id   uuid not null,
  number     text not null,
  room_type  text not null,
  max_guests int  not null default 2 check (max_guests between 1 and 12),
  grid_x     int  not null default 0,   -- position on 3D map grid
  grid_y     int  not null default 0,
  status     text not null default 'available' check (status in ('available','occupied','cleaning','out_of_order')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, number),
  unique (hotel_id, id),
  foreign key (hotel_id, floor_id) references floors(hotel_id, id) on delete restrict
);

create table hotel_amenities (
  id           uuid primary key default gen_random_uuid(),
  hotel_id     uuid not null references hotels(id) on delete cascade,
  floor_id     uuid,
  slug         text not null,
  name         text not null,
  kind         text not null check (kind in ('lobby','reception','restaurant','bar','pool','spa','fitness','conference','concierge','service','other')),
  description  text not null default '',
  opening_hours jsonb not null default '{}'::jsonb,   -- {"mon":[["06:00","22:00"]], ...}
  location_hint text,
  grid_x int not null default 0, grid_y int not null default 0, grid_w int not null default 1, grid_h int not null default 1,
  image_path   text,
  is_guest_visible boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (hotel_id, slug),
  foreign key (hotel_id, floor_id) references floors(hotel_id, id) on delete set null (floor_id)
);

create table hotel_services (
  id            uuid primary key default gen_random_uuid(),
  hotel_id      uuid not null references hotels(id) on delete cascade,
  department_id uuid,
  amenity_id    uuid references hotel_amenities(id) on delete set null,
  slug          text not null,
  name          text not null,
  category      request_category not null,
  description   text not null default '',
  price_cents   int check (price_cents is null or price_cents >= 0),  -- null = complimentary / not priced
  availability  jsonb not null default '{}'::jsonb,
  is_requestable boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (hotel_id, slug),
  foreign key (hotel_id, department_id) references departments(hotel_id, id) on delete set null (department_id)
);

create or replace function tags_text(text[]) returns text language sql immutable parallel safe as $$ select array_to_string($1, ' ') $$;

-- Verified facts for RAG. Only published rows are retrievable by the AI.
create table hotel_knowledge (
  id          uuid primary key default gen_random_uuid(),
  hotel_id    uuid not null references hotels(id) on delete cascade,
  topic       text not null,
  title       text not null,
  body        text not null,
  tags        text[] not null default '{}',
  is_published boolean not null default true,
  verified_by uuid references users(id) on delete set null,
  verified_at timestamptz,
  search      tsvector generated always as (to_tsvector('english', title || ' ' || body || ' ' || tags_text(tags))) stored,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index hotel_knowledge_search on hotel_knowledge using gin(search);
create index hotel_knowledge_trgm on hotel_knowledge using gin(title gin_trgm_ops);

-- ───────────────────────── guests & stays ─────────────────────────
create table guests (
  id         uuid primary key default gen_random_uuid(),
  hotel_id   uuid not null references hotels(id) on delete cascade,
  user_id    uuid references users(id) on delete set null,
  full_name  text not null,
  email      text,
  phone      text,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (hotel_id, user_id),
  unique (hotel_id, id)
);

create table guest_stays (
  id          uuid primary key default gen_random_uuid(),
  hotel_id    uuid not null references hotels(id) on delete cascade,
  guest_id    uuid not null,
  room_id     uuid,
  check_in    timestamptz not null,
  check_out   timestamptz not null,
  status      stay_status not null default 'reserved',
  adults      int not null default 1 check (adults >= 1),
  children    int not null default 0 check (children >= 0),
  confirmation_code text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (check_out > check_in),
  unique (hotel_id, confirmation_code),
  unique (hotel_id, id),
  foreign key (hotel_id, guest_id) references guests(hotel_id, id) on delete cascade,
  foreign key (hotel_id, room_id)  references rooms(hotel_id, id)  on delete set null (room_id)
);
create index guest_stays_active on guest_stays(hotel_id, status) where status = 'active';

-- ───────────────────────── requests ─────────────────────────
create sequence service_request_number_seq;

create table service_requests (
  id             uuid primary key default gen_random_uuid(),
  hotel_id       uuid not null references hotels(id) on delete cascade,
  ref            text not null default ('SR-' || lpad(nextval('service_request_number_seq')::text, 6, '0')),
  stay_id        uuid,
  room_id        uuid,
  department_id  uuid,
  service_id     uuid references hotel_services(id) on delete set null,
  category       request_category not null,
  priority       request_priority not null default 'normal',
  status         request_status   not null default 'new',
  title          text not null check (length(title) between 3 and 140),
  description    text not null default '' check (length(description) <= 4000),
  source         request_source not null,
  -- routing provenance: what the AI/rules suggested and what was applied
  routing        jsonb not null default '{}'::jsonb,
  created_by     uuid references users(id) on delete set null,
  sla_due_at     timestamptz,
  first_response_at timestamptz,
  completed_at   timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (hotel_id, ref),
  unique (hotel_id, id),
  foreign key (hotel_id, stay_id)       references guest_stays(hotel_id, id) on delete set null (stay_id),
  foreign key (hotel_id, room_id)       references rooms(hotel_id, id)       on delete set null (room_id),
  foreign key (hotel_id, department_id) references departments(hotel_id, id) on delete set null (department_id)
);
create index service_requests_queue on service_requests(hotel_id, department_id, status, priority, created_at desc);
create index service_requests_stay  on service_requests(stay_id, created_at desc);
create index service_requests_created on service_requests(hotel_id, created_at);

create table request_assignments (
  id           uuid primary key default gen_random_uuid(),
  hotel_id     uuid not null references hotels(id) on delete cascade,
  request_id   uuid not null,
  staff_id     uuid not null,
  assigned_by  uuid references users(id) on delete set null,
  is_current   boolean not null default true,
  assigned_at  timestamptz not null default now(),
  released_at  timestamptz,
  foreign key (hotel_id, request_id) references service_requests(hotel_id, id) on delete cascade,
  foreign key (hotel_id, staff_id)   references staff_profiles(hotel_id, id)   on delete cascade
);
create unique index request_assignments_one_current on request_assignments(request_id) where is_current;

create table request_status_history (
  id           uuid primary key default gen_random_uuid(),
  hotel_id     uuid not null references hotels(id) on delete cascade,
  request_id   uuid not null,
  from_status  request_status,
  to_status    request_status not null,
  note         text,
  is_internal  boolean not null default false,  -- internal notes never shown to guests
  changed_by   uuid references users(id) on delete set null,
  created_at   timestamptz not null default now(),
  foreign key (hotel_id, request_id) references service_requests(hotel_id, id) on delete cascade
);
create index request_status_history_req on request_status_history(request_id, created_at);
create index request_status_history_hotel_time on request_status_history(hotel_id, created_at);

-- ───────────────────────── conversations ─────────────────────────
create table conversations (
  id          uuid primary key default gen_random_uuid(),
  hotel_id    uuid not null references hotels(id) on delete cascade,
  stay_id     uuid,
  user_id     uuid not null references users(id) on delete cascade,
  channel     text not null default 'concierge',
  handed_off  boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (hotel_id, id),
  foreign key (hotel_id, stay_id) references guest_stays(hotel_id, id) on delete set null (stay_id)
);

create table messages (
  id              uuid primary key default gen_random_uuid(),
  hotel_id        uuid not null references hotels(id) on delete cascade,
  conversation_id uuid not null,
  role            message_role not null,
  content         text not null default '',
  tool_name       text,
  tool_payload    jsonb,
  intent          text,
  request_id      uuid references service_requests(id) on delete set null,
  model           text,
  tokens_in       int, tokens_out int,
  created_at      timestamptz not null default now(),
  foreign key (hotel_id, conversation_id) references conversations(hotel_id, id) on delete cascade
);
create index messages_conv on messages(conversation_id, created_at);

-- ───────────────────────── engagement ─────────────────────────
create table notifications (
  id          uuid primary key default gen_random_uuid(),
  hotel_id    uuid not null references hotels(id) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  kind        text not null,
  title       text not null,
  body        text not null default '',
  request_id  uuid references service_requests(id) on delete cascade,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index notifications_user_unread on notifications(user_id, created_at desc) where read_at is null;

create table feedback (
  id          uuid primary key default gen_random_uuid(),
  hotel_id    uuid not null references hotels(id) on delete cascade,
  stay_id     uuid not null,
  request_id  uuid references service_requests(id) on delete set null,
  rating      int  not null check (rating between 1 and 5),
  comment     text check (length(comment) <= 2000),
  created_at  timestamptz not null default now(),
  foreign key (hotel_id, stay_id) references guest_stays(hotel_id, id) on delete cascade,
  unique (stay_id, request_id)
);

create table audit_logs (
  id          bigint generated always as identity primary key,
  hotel_id    uuid references hotels(id) on delete set null,
  actor_id    uuid references users(id) on delete set null,
  actor_kind  text not null default 'user' check (actor_kind in ('user','ai','system')),
  action      text not null,
  entity      text not null,
  entity_id   uuid,
  data        jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index audit_logs_hotel_time on audit_logs(hotel_id, created_at desc);

-- Postgres-backed rate limiting (no extra infra on Vercel)
create table rate_limits (
  key         text primary key,
  tokens      numeric not null,
  updated_at  timestamptz not null default now()
);

-- updated_at triggers
do $$ declare t text; begin
  foreach t in array array['hotels','subscriptions','users','departments','staff_profiles','rooms','hotel_amenities',
                           'hotel_services','hotel_knowledge','guests','guest_stays','service_requests','conversations']
  loop execute format('create trigger %I_updated before update on %I for each row execute function set_updated_at()', t, t);
  end loop; end $$;

insert into roles(key,label,rank) values
  ('super_admin','Super Admin',100),('hotel_admin','Hotel Admin',80),('hotel_manager','Hotel Manager',60),
  ('department_head','Department Head',40),('staff','Staff Member',20),('guest','Guest',0);
