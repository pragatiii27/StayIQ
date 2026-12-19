-- Live demo: the fictional Aurelia Grand team as auth users WITHOUT passwords (nobody can sign in as them).
-- They own the seeded history. Visitors sign in anonymously and claim a persona instead (see claim_demo_persona).
-- Run after the migrations and BEFORE seed.sql. Safe to run more than once.
insert into auth.users(id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e, jsonb_build_object('full_name', n), now(), now()
from (values
  ('super@stayiq.demo','Platform Super Admin'),('admin@aurelia.demo','Arjun Rao'),('manager@aurelia.demo','Sofia Lindqvist'),
  ('hk.head@aurelia.demo','Priya Nair'),('hk.staff@aurelia.demo','Tomas Reyes'),('eng.staff@aurelia.demo','Kenji Watanabe'),
  ('guest@aurelia.demo','Meera Kapoor'),('guest2@aurelia.demo','Daniel Okafor'),('admin@harbourview.demo','Other Hotel Admin'),
  ('frontdesk@aurelia.demo','Riya Desai'),('dining@aurelia.demo','Arun Mehta'),('concierge@aurelia.demo','Léa Martin')
) as v(e, n)
where not exists (select 1 from auth.users u where u.email = v.e);
