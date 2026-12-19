-- Live demo: link the seeded team to the app's personas and add the three departments' staff seed.sql doesn't create.
-- Run AFTER seed.sql. Safe to run more than once.
do $$
declare h uuid := '00000000-0000-4000-a000-000000000001';
begin
  update public.users u set demo_persona = v.p from (values
    ('manager@aurelia.demo','mgr-sofia'),('hk.staff@aurelia.demo','staff-tomas'),('eng.staff@aurelia.demo','staff-kenji'),
    ('guest@aurelia.demo','guest-meera'),('guest2@aurelia.demo','guest-daniel'),
    ('frontdesk@aurelia.demo','staff-riya'),('dining@aurelia.demo','staff-arun'),('concierge@aurelia.demo','staff-lea')
  ) as v(e, p) where u.email = v.e;

  insert into staff_profiles(hotel_id, user_id, role, department_id, title, is_on_shift)
  select h, u.id, 'staff', d.id, v.t, true
  from (values ('frontdesk@aurelia.demo','front-desk','Guest Services Agent'),
               ('dining@aurelia.demo','room-service','In-Room Dining'),
               ('concierge@aurelia.demo','concierge','Concierge')) as v(e, slug, t)
  join public.users u on u.email = v.e
  join departments d on d.hotel_id = h and d.slug = v.slug
  on conflict (hotel_id, user_id) do nothing;

  -- Give finished seed requests a person who handled them, so the manager's staff table isn't empty.
  insert into request_assignments(hotel_id, request_id, staff_id, is_current, assigned_at)
  select r.hotel_id, r.id, sp.id, true, coalesce(r.first_response_at, r.created_at)
  from service_requests r
  join lateral (select s.id from staff_profiles s where s.hotel_id = r.hotel_id and s.department_id = r.department_id
                and s.role = 'staff' order by s.created_at limit 1) sp on true
  where r.hotel_id = h and r.status in ('completed','in_progress')
    and not exists (select 1 from request_assignments a where a.request_id = r.id);
end $$;

-- Tidy the generated history so the live demo reads like a real shift:
-- spread requests over the rooms, close old open ones, and keep ten fresh ones from the last hour or so.
do $$
declare h uuid := '00000000-0000-4000-a000-000000000001';
begin
  update service_requests r set room_id = (select id from rooms where hotel_id = h order by md5(r.id::text || rooms.id::text) limit 1)
  where r.hotel_id = h and r.stay_id is null and r.routing->>'applied_by' = 'seed';

  with fresh as (
    select id, row_number() over (order by created_at desc) as n from service_requests
    where hotel_id = h and routing->>'applied_by' = 'seed' and status in ('queued','in_progress') order by created_at desc limit 10
  )
  update service_requests r set created_at = now() - make_interval(mins => (6 + f.n * 9)::int),
         sla_due_at = now() - make_interval(mins => (6 + f.n * 9)::int) + interval '60 minutes',
         first_response_at = case when r.status = 'in_progress' then now() - make_interval(mins => (f.n * 7)::int) end
  from fresh f where r.id = f.id;

  update service_requests set status = 'completed',
         first_response_at = coalesce(first_response_at, created_at + interval '6 minutes'),
         completed_at = coalesce(completed_at, created_at + interval '38 minutes')
  where hotel_id = h and routing->>'applied_by' = 'seed' and status in ('queued','in_progress')
    and created_at < now() - interval '3 hours';

  update request_status_history hst set to_status = r.status, created_at = coalesce(r.completed_at, r.created_at)
  from service_requests r where hst.request_id = r.id and r.routing->>'applied_by' = 'seed' and hst.note = 'Seeded history';
end $$;
