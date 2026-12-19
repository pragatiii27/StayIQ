-- Live demo on Supabase: one-click demo personas (anonymous sign-in, no passwords),
-- extra request RPCs the app needs, a single RLS-respecting read for the app, and Realtime.

-- Anonymous users have no email; keep public.users.email unique and non-null.
create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.users(id, email, full_name)
  values (new.id, coalesce(new.email, 'anon-' || new.id || '@guest.stayiq.demo'),
          coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

-- Which demo persona (from src/lib/demo/people.ts) a user is acting as.
alter table users add column if not exists demo_persona text;

-- ───────────── persona lookups (definer: return only the persona id, never the row) ─────────────
create or replace function app.persona_of_user(u uuid) returns text
language sql stable security definer set search_path = public as $$
  select demo_persona from users where id = u
$$;
create or replace function app.persona_of_staff(sp uuid) returns text
language sql stable security definer set search_path = public as $$
  select u.demo_persona from staff_profiles s join users u on u.id = s.user_id where s.id = sp
$$;
create or replace function app.persona_of_stay(st uuid) returns text
language sql stable security definer set search_path = public as $$
  select u.demo_persona from guest_stays s join guests g on g.id = s.guest_id join users u on u.id = g.user_id where s.id = st
$$;
create or replace function app.dept_slug(d uuid) returns text
language sql stable security definer set search_path = public as $$ select slug from departments where id = d $$;
create or replace function app.room_number(r uuid) returns text
language sql stable security definer set search_path = public as $$ select number from rooms where id = r $$;

-- ───────────── claim a demo persona for the signed-in (anonymous) user ─────────────
create or replace function public.claim_demo_persona(p_persona text)
returns text language plpgsql security definer set search_path = public as $$
declare
  h uuid := '00000000-0000-4000-a000-000000000001';
  uid uuid := auth.uid();
  kind text; nm text; rl app_role; dslug text; ttl text; room text;
  d uuid; g uuid; rm uuid;
begin
  if uid is null then raise exception 'NOT_SIGNED_IN' using errcode = '42501'; end if;
  if not public.take_rate_token('claim:' || uid, 20, 0.2) then raise exception 'RATE_LIMITED' using errcode = '54000'; end if;

  select v.kind, v.nm, v.rl::app_role, v.dslug, v.ttl, v.room into kind, nm, rl, dslug, ttl, room from (values
    ('guest-meera',  'guest', 'Meera Kapoor',    null,            null,           'Guest',                  '402'),
    ('guest-daniel', 'guest', 'Daniel Okafor',   null,            null,           'Guest',                  '518'),
    ('staff-tomas',  'staff', 'Tomas Reyes',     'staff',         'housekeeping', 'Room Attendant',         null),
    ('staff-kenji',  'staff', 'Kenji Watanabe',  'staff',         'engineering',  'Maintenance Technician', null),
    ('staff-riya',   'staff', 'Riya Desai',      'staff',         'front-desk',   'Guest Services Agent',   null),
    ('staff-arun',   'staff', 'Arun Mehta',      'staff',         'room-service', 'In-Room Dining',         null),
    ('staff-lea',    'staff', 'Léa Martin',      'staff',         'concierge',    'Concierge',              null),
    ('mgr-sofia',    'staff', 'Sofia Lindqvist', 'hotel_manager', null,           'General Manager',        null)
  ) as v(id, kind, nm, rl, dslug, ttl, room) where v.id = p_persona;
  if kind is null then raise exception 'UNKNOWN_PERSONA' using errcode = '22023'; end if;

  insert into users(id, email, full_name) values (uid, 'anon-' || uid || '@guest.stayiq.demo', nm) on conflict (id) do nothing;
  update users set demo_persona = p_persona, full_name = nm where id = uid;

  if kind = 'staff' then
    delete from guests where hotel_id = h and user_id = uid;
    select id into d from departments where hotel_id = h and slug = dslug;
    insert into staff_profiles(hotel_id, user_id, role, department_id, title, is_on_shift)
    values (h, uid, rl, d, ttl, true)
    on conflict (hotel_id, user_id) do update set role = excluded.role, department_id = excluded.department_id,
      title = excluded.title, is_active = true, is_on_shift = true;
  else
    delete from staff_profiles where hotel_id = h and user_id = uid;
    insert into guests(hotel_id, user_id, full_name) values (h, uid, nm)
    on conflict (hotel_id, user_id) do update set full_name = excluded.full_name
    returning id into g;
    select id into rm from rooms where hotel_id = h and number = room;
    update guest_stays set status = 'checked_out' where guest_id = g and status = 'active' and room_id is distinct from rm;
    if not exists (select 1 from guest_stays where guest_id = g and status = 'active') then
      insert into guest_stays(hotel_id, guest_id, room_id, check_in, check_out, status, adults, confirmation_code)
      values (h, g, rm, now() - interval '1 day', now() + interval '3 days', 'active', 1, 'DEMO-' || upper(substr(md5(uid::text || clock_timestamp()::text), 1, 8)));
    end if;
  end if;
  return p_persona;
end $$;

-- ───────────── extra write paths (still the only way to change requests) ─────────────
-- Staff logs a request for a room or a place (e.g. a phone call to the front desk).
create or replace function public.create_staff_request(
  p_room text, p_location text, p_category request_category, p_priority request_priority,
  p_department_slug text, p_title text, p_description text, p_routing jsonb)
returns service_requests language plpgsql security definer set search_path = public as $$
declare h uuid := '00000000-0000-4000-a000-000000000001'; d uuid; rm uuid; st uuid; r service_requests;
begin
  if not app.is_member(h) then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if not public.take_rate_token('staffreq:' || auth.uid(), 20, 0.2) then raise exception 'RATE_LIMITED' using errcode = '54000'; end if;
  if p_priority = 'urgent' and coalesce(p_routing->>'urgent_rule','') = '' then p_priority := 'high'; end if;
  select id into d from departments where hotel_id = h and slug = p_department_slug and is_active;
  if p_room is not null then
    select id into rm from rooms where hotel_id = h and number = p_room;
    select id into st from guest_stays where hotel_id = h and room_id = rm and status = 'active' order by check_in desc limit 1;
  end if;
  insert into service_requests(hotel_id, stay_id, room_id, department_id, category, priority, status, title, description,
                               source, routing, created_by, sla_due_at)
  values (h, st, rm, d, p_category, p_priority, (case when d is null then 'new' else 'queued' end)::request_status,
          left(p_title,140), left(coalesce(p_description,''),4000), 'staff',
          coalesce(p_routing,'{}'::jsonb) || jsonb_build_object('location', p_location), auth.uid(), app.sla_due(d, p_priority))
  returning * into r;
  insert into request_status_history(hotel_id, request_id, from_status, to_status, note, changed_by)
  values (h, r.id, null, r.status, 'Logged by staff', auth.uid());
  perform app.audit(h, 'request.create', 'service_requests', r.id, jsonb_build_object('source','staff'));
  return r;
end $$;

create or replace function public.add_request_note(p_request uuid, p_note text, p_internal boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests;
begin
  select * into r from service_requests where id = p_request;
  if r.id is null or not app.is_member(r.hotel_id) or not app.can_see_request(r.hotel_id, r.department_id, r.stay_id) then
    raise exception 'NOT_FOUND' using errcode = '42501';
  end if;
  if length(trim(coalesce(p_note,''))) = 0 then raise exception 'EMPTY_NOTE' using errcode = '22023'; end if;
  insert into request_status_history(hotel_id, request_id, from_status, to_status, note, is_internal, changed_by)
  values (r.hotel_id, r.id, r.status, r.status, left(p_note, 2000), p_internal, auth.uid());
end $$;

create or replace function public.guest_cancel_request(p_request uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests;
begin
  select * into r from service_requests where id = p_request for update;
  if r.id is null or r.stay_id is null or r.stay_id not in (select app.my_stay_ids()) then
    raise exception 'NOT_FOUND' using errcode = '42501';
  end if;
  if r.status not in ('new','queued') then raise exception 'TOO_LATE_TO_CANCEL' using errcode = '22023'; end if;
  update service_requests set status = 'cancelled' where id = r.id;
  insert into request_status_history(hotel_id, request_id, from_status, to_status, note, changed_by)
  values (r.hotel_id, r.id, r.status, 'cancelled', 'Cancelled by guest', auth.uid());
end $$;

create or replace function public.rate_request(p_request uuid, p_score int, p_comment text)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests;
begin
  select * into r from service_requests where id = p_request;
  if r.id is null or r.stay_id is null or r.stay_id not in (select app.my_stay_ids()) then
    raise exception 'NOT_FOUND' using errcode = '42501';
  end if;
  if r.status <> 'completed' then raise exception 'NOT_COMPLETED' using errcode = '22023'; end if;
  insert into feedback(hotel_id, stay_id, request_id, rating, comment)
  values (r.hotel_id, r.stay_id, r.id, p_score, nullif(left(coalesce(p_comment,''), 2000), ''))
  on conflict (stay_id, request_id) do update set rating = excluded.rating, comment = excluded.comment;
end $$;

-- ───────────── one read for the app. SECURITY INVOKER, so RLS decides what each persona sees ─────────────
create or replace function public.demo_snapshot()
returns jsonb language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'createdAt')::bigint desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', r.id, 'ref', r.ref,
      'room', app.room_number(r.room_id),
      'location', r.routing->>'location',
      'guestId', app.persona_of_stay(r.stay_id),
      'category', r.category, 'department', app.dept_slug(r.department_id),
      'priority', r.priority, 'status', r.status, 'title', r.title, 'description', r.description,
      'source', case r.source when 'ai_concierge' then 'concierge' when 'staff' then 'staff' else 'guest_app' end,
      'createdAt', (extract(epoch from r.created_at) * 1000)::bigint,
      'slaDueAt', (extract(epoch from coalesce(r.sla_due_at, r.created_at + interval '1 hour')) * 1000)::bigint,
      'firstResponseAt', (extract(epoch from r.first_response_at) * 1000)::bigint,
      'completedAt', (extract(epoch from r.completed_at) * 1000)::bigint,
      'assigneeId', (select app.persona_of_staff(a.staff_id) from request_assignments a where a.request_id = r.id and a.is_current limit 1),
      'routedBy', coalesce(r.routing->>'routed_by', 'rules'),
      'routingNotes', coalesce(r.routing->'notes', '[]'::jsonb),
      'history', coalesce((select jsonb_agg(jsonb_build_object(
          'at', (extract(epoch from hst.created_at) * 1000)::bigint,
          'from', hst.from_status, 'to', hst.to_status,
          'by', coalesce(app.persona_of_user(hst.changed_by), 'system'),
          'note', hst.note, 'internal', hst.is_internal) order by hst.created_at)
        from request_status_history hst where hst.request_id = r.id), '[]'::jsonb),
      'rating', (select jsonb_build_object('score', f.rating, 'comment', f.comment, 'at', (extract(epoch from f.created_at) * 1000)::bigint)
                 from feedback f where f.request_id = r.id limit 1)
    ) as x
    from service_requests r
    where r.hotel_id = '00000000-0000-4000-a000-000000000001' and r.created_at > now() - interval '30 days'
    order by r.created_at desc
    limit 400
  ) s
$$;

grant execute on function public.claim_demo_persona(text), public.create_staff_request(text, text, request_category, request_priority, text, text, text, jsonb),
  public.add_request_note(uuid, text, boolean), public.guest_cancel_request(uuid), public.rate_request(uuid, int, text),
  public.demo_snapshot() to authenticated;

-- Live updates across devices: the app refetches when these change (Realtime still applies RLS).
do $$ begin
  alter publication supabase_realtime add table service_requests, request_status_history;
exception when others then null; end $$;

-- The number the next request will get, so the app can show the right reference straight away.
create or replace function public.demo_next_ref() returns bigint
language sql volatile security definer set search_path = public as $$
  select case when is_called then last_value + 1 else last_value end from service_request_number_seq
$$;
grant execute on function public.demo_next_ref() to authenticated;
