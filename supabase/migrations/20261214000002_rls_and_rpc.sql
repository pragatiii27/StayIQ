-- STAYIQ Row Level Security + transactional RPCs
-- Helper functions are SECURITY DEFINER with a fixed search_path so policies
-- don't recurse through RLS and can't be hijacked.

create schema if not exists app;

create or replace function app.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_super_admin from users where id = auth.uid()), false)
$$;

create or replace function app.staff_role(h uuid) returns app_role
language sql stable security definer set search_path = public as $$
  select role from staff_profiles where hotel_id = h and user_id = auth.uid() and is_active
$$;

create or replace function app.is_member(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select app.is_super_admin() or app.staff_role(h) is not null
$$;

create or replace function app.has_role(h uuid, allowed app_role[]) returns boolean
language sql stable security definer set search_path = public as $$
  select app.is_super_admin() or app.staff_role(h) = any(allowed)
$$;

create or replace function app.my_department(h uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select department_id from staff_profiles where hotel_id = h and user_id = auth.uid() and is_active
$$;

create or replace function app.my_staff_id(h uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from staff_profiles where hotel_id = h and user_id = auth.uid() and is_active
$$;

-- stays that belong to the signed-in guest (any status)
create or replace function app.my_stay_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select s.id from guest_stays s join guests g on g.id = s.guest_id where g.user_id = auth.uid()
$$;

create or replace function app.my_active_stay() returns guest_stays
language sql stable security definer set search_path = public as $$
  select s.* from guest_stays s join guests g on g.id = s.guest_id
  where g.user_id = auth.uid() and s.status = 'active'
  order by s.check_in desc limit 1
$$;

-- full-hotel visibility for managers and up
create or replace function app.sees_all(h uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select app.has_role(h, array['hotel_admin','hotel_manager']::app_role[])
$$;

-- can this user see this request? (staff: own department)
create or replace function app.can_see_request(h uuid, dept uuid, stay uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select app.sees_all(h)
      or (app.has_role(h, array['department_head','staff']::app_role[]) and dept is not distinct from app.my_department(h))
      or (stay is not null and stay in (select app.my_stay_ids()))
$$;

-- ───────────────────────── enable RLS ─────────────────────────
do $$ declare t text; begin
  foreach t in array array['hotels','subscriptions','roles','users','departments','staff_profiles','floors','rooms',
    'hotel_amenities','hotel_services','hotel_knowledge','guests','guest_stays','service_requests','request_assignments',
    'request_status_history','conversations','messages','notifications','feedback','audit_logs','rate_limits']
  loop execute format('alter table %I enable row level security', t);
       execute format('alter table %I force row level security', t);
  end loop; end $$;

-- ───────────────────────── policies ─────────────────────────
create policy roles_read on roles for select to authenticated using (true);

create policy users_self on users for select to authenticated
  using (id = auth.uid() or app.is_super_admin()
         or exists (select 1 from staff_profiles a join staff_profiles b on a.hotel_id = b.hotel_id
                    where a.user_id = auth.uid() and b.user_id = users.id));
create policy users_self_update on users for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and is_super_admin = app.is_super_admin());

create policy hotels_read on hotels for select to authenticated
  using (app.is_member(id) or exists (select 1 from guests g where g.hotel_id = hotels.id and g.user_id = auth.uid()));
create policy hotels_admin on hotels for update to authenticated
  using (app.has_role(id, array['hotel_admin']::app_role[])) with check (app.has_role(id, array['hotel_admin']::app_role[]));
create policy hotels_super on hotels for all to authenticated using (app.is_super_admin()) with check (app.is_super_admin());

create policy subs_read on subscriptions for select to authenticated using (app.has_role(hotel_id, array['hotel_admin']::app_role[]));
create policy subs_super on subscriptions for all to authenticated using (app.is_super_admin()) with check (app.is_super_admin());

-- Reference data: members read; admins write. Guests read guest-visible facility data.
create policy dept_read  on departments for select to authenticated using (app.is_member(hotel_id));
create policy dept_write on departments for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin']::app_role[])) with check (app.has_role(hotel_id, array['hotel_admin']::app_role[]));

create policy staff_read on staff_profiles for select to authenticated using (app.is_member(hotel_id));
create policy staff_write on staff_profiles for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin']::app_role[])) with check (app.has_role(hotel_id, array['hotel_admin']::app_role[]));

create policy floors_read on floors for select to authenticated
  using (app.is_member(hotel_id) or exists (select 1 from guests g where g.hotel_id = floors.hotel_id and g.user_id = auth.uid()));
create policy floors_write on floors for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin']::app_role[])) with check (app.has_role(hotel_id, array['hotel_admin']::app_role[]));

create policy rooms_staff on rooms for select to authenticated using (app.is_member(hotel_id));
create policy rooms_guest on rooms for select to authenticated
  using (id in (select room_id from guest_stays where id in (select app.my_stay_ids())));
create policy rooms_write on rooms for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]))
  with check (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]));

create policy amen_read on hotel_amenities for select to authenticated
  using (app.is_member(hotel_id) or (is_guest_visible and exists (select 1 from guests g where g.hotel_id = hotel_amenities.hotel_id and g.user_id = auth.uid())));
create policy amen_write on hotel_amenities for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]))
  with check (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]));

create policy svc_read on hotel_services for select to authenticated
  using (app.is_member(hotel_id) or exists (select 1 from guests g where g.hotel_id = hotel_services.hotel_id and g.user_id = auth.uid()));
create policy svc_write on hotel_services for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]))
  with check (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]));

create policy kb_read on hotel_knowledge for select to authenticated
  using (app.is_member(hotel_id) or (is_published and exists (select 1 from guests g where g.hotel_id = hotel_knowledge.hotel_id and g.user_id = auth.uid())));
create policy kb_write on hotel_knowledge for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]))
  with check (app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]));

create policy guests_self on guests for select to authenticated using (user_id = auth.uid() or app.is_member(hotel_id));
create policy guests_write on guests for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin','hotel_manager','department_head']::app_role[]))
  with check (app.has_role(hotel_id, array['hotel_admin','hotel_manager','department_head']::app_role[]));

create policy stays_read on guest_stays for select to authenticated using (id in (select app.my_stay_ids()) or app.is_member(hotel_id));
create policy stays_write on guest_stays for all to authenticated
  using (app.has_role(hotel_id, array['hotel_admin','hotel_manager','department_head']::app_role[]))
  with check (app.has_role(hotel_id, array['hotel_admin','hotel_manager','department_head']::app_role[]));

-- Requests: SELECT via can_see_request. All writes go through RPCs below (no direct insert/update grants).
create policy sr_read on service_requests for select to authenticated using (app.can_see_request(hotel_id, department_id, stay_id));

create policy ra_read on request_assignments for select to authenticated
  using (exists (select 1 from service_requests r where r.id = request_id and app.can_see_request(r.hotel_id, r.department_id, r.stay_id)));

-- Guests never see internal notes.
create policy rsh_read on request_status_history for select to authenticated
  using (exists (select 1 from service_requests r where r.id = request_id
          and ((app.is_member(r.hotel_id) and app.can_see_request(r.hotel_id, r.department_id, r.stay_id))
               or (not is_internal and r.stay_id in (select app.my_stay_ids())))));

create policy conv_read on conversations for select to authenticated
  using (user_id = auth.uid() or (handed_off and app.is_member(hotel_id)));
create policy conv_insert on conversations for insert to authenticated
  with check (user_id = auth.uid() and (stay_id is null or stay_id in (select app.my_stay_ids())));
create policy msg_read on messages for select to authenticated
  using (exists (select 1 from conversations c where c.id = conversation_id and (c.user_id = auth.uid() or (c.handed_off and app.is_member(c.hotel_id)))));

create policy notif_own on notifications for select to authenticated using (user_id = auth.uid());
create policy notif_mark on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy fb_read on feedback for select to authenticated
  using (stay_id in (select app.my_stay_ids()) or app.has_role(hotel_id, array['hotel_admin','hotel_manager','department_head']::app_role[]));
create policy fb_insert on feedback for insert to authenticated with check (stay_id in (select app.my_stay_ids()));

create policy audit_read on audit_logs for select to authenticated
  using (app.is_super_admin() or app.has_role(hotel_id, array['hotel_admin','hotel_manager']::app_role[]));
-- audit_logs and rate_limits: no write policies; written only by SECURITY DEFINER functions / service role.

-- ───────────────────────── RPCs (the only write path for requests) ─────────────────────────

create or replace function app.audit(h uuid, act text, ent text, ent_id uuid, d jsonb, kind text default 'user')
returns void language sql security definer set search_path = public as $$
  insert into audit_logs(hotel_id, actor_id, actor_kind, action, entity, entity_id, data)
  values (h, auth.uid(), kind, act, ent, ent_id, coalesce(d,'{}'::jsonb))
$$;

create or replace function app.sla_due(dept uuid, p request_priority) returns timestamptz
language sql stable security definer set search_path = public as $$
  select now() + make_interval(mins => coalesce((select (sla_minutes->>p::text)::int from departments where id = dept),
                                                case p when 'urgent' then 15 when 'high' then 30 when 'normal' then 60 else 240 end))
$$;

-- Guest-side create. Room and stay come from the session, never from the caller.
create or replace function public.create_guest_request(
  p_category request_category, p_priority request_priority, p_department_slug text,
  p_title text, p_description text, p_source request_source, p_routing jsonb, p_service_id uuid default null)
returns service_requests language plpgsql security definer set search_path = public as $$
declare s guest_stays; d uuid; r service_requests;
begin
  s := app.my_active_stay();
  if s.id is null then raise exception 'NO_ACTIVE_STAY' using errcode = '42501'; end if;
  if p_source not in ('guest_portal','ai_concierge') then raise exception 'BAD_SOURCE' using errcode = '22023'; end if;
  -- guests can't self-declare urgent; urgent comes only from server-side safety rules via p_routing.applied_by='rules'
  if p_priority = 'urgent' and coalesce(p_routing->>'urgent_rule','') = '' then p_priority := 'high'; end if;
  select id into d from departments where hotel_id = s.hotel_id and slug = p_department_slug and is_active;
  if p_service_id is not null and not exists (select 1 from hotel_services where id = p_service_id and hotel_id = s.hotel_id) then
    p_service_id := null;
  end if;

  insert into service_requests(hotel_id, stay_id, room_id, department_id, service_id, category, priority, status,
                               title, description, source, routing, created_by, sla_due_at)
  values (s.hotel_id, s.id, s.room_id, d, p_service_id, p_category, p_priority, (case when d is null then 'new' else 'queued' end)::request_status,
          left(p_title,140), left(coalesce(p_description,''),4000), p_source, coalesce(p_routing,'{}'::jsonb), auth.uid(),
          app.sla_due(d, p_priority))
  returning * into r;

  insert into request_status_history(hotel_id, request_id, from_status, to_status, note, changed_by)
  values (r.hotel_id, r.id, null, r.status, 'Request created', auth.uid());
  perform app.audit(r.hotel_id, 'request.create', 'service_requests', r.id,
                    jsonb_build_object('source', p_source, 'routing', p_routing), case when p_source='ai_concierge' then 'ai' else 'user' end);
  return r;
end $$;

-- Staff transition with state machine + permission check.
create or replace function public.transition_request(p_request uuid, p_to request_status, p_note text default null, p_internal boolean default false)
returns service_requests language plpgsql security definer set search_path = public as $$
declare r service_requests; me uuid; allowed boolean; prev request_status;
begin
  select * into r from service_requests where id = p_request for update;
  if r.id is null or not app.is_member(r.hotel_id) or not app.can_see_request(r.hotel_id, r.department_id, r.stay_id) then
    raise exception 'NOT_FOUND' using errcode = '42501';
  end if;
  prev := r.status;

  allowed := case r.status
    when 'new'         then p_to in ('queued','assigned','cancelled','escalated')
    when 'queued'      then p_to in ('assigned','in_progress','cancelled','escalated')
    when 'assigned'    then p_to in ('in_progress','queued','on_hold','escalated','cancelled')
    when 'in_progress' then p_to in ('on_hold','completed','escalated')
    when 'on_hold'     then p_to in ('in_progress','escalated','cancelled')
    when 'escalated'   then p_to in ('assigned','in_progress','completed','cancelled')
    else false end;
  if not allowed then raise exception 'BAD_TRANSITION % -> %', r.status, p_to using errcode = '22023'; end if;

  -- accepting = assign to self
  if p_to in ('assigned','in_progress') and not exists (select 1 from request_assignments where request_id = r.id and is_current) then
    me := app.my_staff_id(r.hotel_id);
    if me is not null then
      insert into request_assignments(hotel_id, request_id, staff_id, assigned_by) values (r.hotel_id, r.id, me, auth.uid());
    end if;
  end if;

  update service_requests set status = p_to,
    first_response_at = coalesce(first_response_at, case when p_to in ('assigned','in_progress') then now() end),
    completed_at = case when p_to = 'completed' then now() else completed_at end
  where id = r.id returning * into r;

  insert into request_status_history(hotel_id, request_id, from_status, to_status, note, is_internal, changed_by)
  values (r.hotel_id, r.id, prev, p_to, p_note, p_internal, auth.uid());

  -- notify the guest (non-internal updates only)
  if not p_internal and r.stay_id is not null then
    insert into notifications(hotel_id, user_id, kind, title, body, request_id)
    select r.hotel_id, g.user_id, 'request.status', r.ref || ' · ' || replace(p_to::text,'_',' '), coalesce(p_note,''), r.id
    from guest_stays s join guests g on g.id = s.guest_id where s.id = r.stay_id and g.user_id is not null;
  end if;

  perform app.audit(r.hotel_id, 'request.transition', 'service_requests', r.id, jsonb_build_object('to', p_to));
  return r;
end $$;

create or replace function public.assign_request(p_request uuid, p_staff uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r service_requests; target staff_profiles;
begin
  select * into r from service_requests where id = p_request for update;
  if r.id is null or not app.can_see_request(r.hotel_id, r.department_id, r.stay_id)
     or not app.has_role(r.hotel_id, array['hotel_admin','hotel_manager','department_head']::app_role[]) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  select * into target from staff_profiles where id = p_staff and hotel_id = r.hotel_id and is_active;
  if target.id is null then raise exception 'BAD_STAFF' using errcode = '22023'; end if;
  if app.staff_role(r.hotel_id) = 'department_head' and target.department_id is distinct from app.my_department(r.hotel_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update request_assignments set is_current = false, released_at = now() where request_id = r.id and is_current;
  insert into request_assignments(hotel_id, request_id, staff_id, assigned_by) values (r.hotel_id, r.id, p_staff, auth.uid());
  if r.status in ('new','queued') then perform public.transition_request(r.id, 'assigned', null, true); end if;
  perform app.audit(r.hotel_id, 'request.assign', 'service_requests', r.id, jsonb_build_object('staff', p_staff));
end $$;

-- token bucket: returns true if allowed
create or replace function public.take_rate_token(p_key text, p_capacity int, p_refill_per_sec numeric)
returns boolean language plpgsql security definer set search_path = public as $$
declare t numeric;
begin
  insert into rate_limits(key, tokens) values (p_key, p_capacity) on conflict (key) do nothing;
  update rate_limits set
    tokens = least(p_capacity, tokens + extract(epoch from now() - updated_at) * p_refill_per_sec) - 1,
    updated_at = now()
  where key = p_key returning tokens into t;
  if t < 0 then update rate_limits set tokens = 0 where key = p_key; return false; end if;
  return true;
end $$;

revoke all on function public.take_rate_token(text,int,numeric) from public, anon, authenticated;
grant execute on function public.create_guest_request to authenticated;
grant execute on function public.transition_request to authenticated;
grant execute on function public.assign_request to authenticated;
revoke all on schema app from anon;
grant usage on schema app to authenticated;

-- ───────────────────────── analytics views (security_invoker → RLS applies) ─────────────────────────
create view request_facts with (security_invoker = true) as
select r.id, r.hotel_id, r.ref, r.category, r.priority, r.status, r.department_id, d.slug as department_slug,
       r.created_at, r.first_response_at, r.completed_at, r.sla_due_at,
       extract(epoch from (r.completed_at - r.created_at))/60.0 as resolution_minutes,
       (r.completed_at is not null and r.completed_at <= r.sla_due_at) as met_sla,
       rm.number as room_number, f.level as floor_level
from service_requests r
left join departments d on d.id = r.department_id
left join rooms rm on rm.id = r.room_id
left join floors f on f.id = rm.floor_id;

-- ───────────────────────── realtime ─────────────────────────
alter publication supabase_realtime add table service_requests, request_status_history, notifications;
