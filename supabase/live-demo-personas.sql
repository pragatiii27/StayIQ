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
