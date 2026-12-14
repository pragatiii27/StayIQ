-- RLS + RPC security tests. Each block raises on failure; the run stops at the first failure.
\set ON_ERROR_STOP 1
select id as guest  from auth.users where email = 'guest@aurelia.demo' \gset
select id as guest2 from auth.users where email = 'guest2@aurelia.demo' \gset
select id as hk     from auth.users where email = 'hk.staff@aurelia.demo' \gset
select id as head   from auth.users where email = 'hk.head@aurelia.demo' \gset
select id as eng    from auth.users where email = 'eng.staff@aurelia.demo' \gset
select id as mgr    from auth.users where email = 'manager@aurelia.demo' \gset
select id as other  from auth.users where email = 'admin@harbourview.demo' \gset

-- ── T1: guest creates a request; stay + room come from the session ──
set role authenticated; select set_config('request.jwt.claim.sub', :'guest', false) \g /dev/null
do $$ declare r service_requests; begin
  r := create_guest_request('housekeeping','normal','housekeeping','Two extra towels','', 'ai_concierge','{"applied_by":"rules"}');
  if r.room_id <> (select id from rooms where number = '402') then raise exception 'T1 FAIL: wrong room'; end if;
  if r.status <> 'queued' then raise exception 'T1 FAIL: status %', r.status; end if;
  perform set_config('test.req1', r.id::text, false);
  raise notice 'T1 PASS guest request created as % in room 402', r.ref;
end $$;

-- ── T2: guest cannot self-declare urgent ──
do $$ declare r service_requests; begin
  r := create_guest_request('maintenance','urgent','engineering','AC leaking','water on floor','guest_portal','{}');
  if r.priority <> 'high' then raise exception 'T2 FAIL: priority %', r.priority; end if;
  perform set_config('test.req2', r.id::text, false);
  raise notice 'T2 PASS self-declared urgent downgraded to high';
end $$;

-- ── T3: guest sees only their own requests; no direct insert ──
do $$ declare n int; begin
  select count(*) into n from service_requests;
  if n <> 2 then raise exception 'T3 FAIL: guest sees % requests', n; end if;
  begin
    insert into service_requests(hotel_id, category, title, source) select id, 'other', 'sneaky', 'guest_portal' from hotels limit 1;
    raise exception 'T3 FAIL: direct insert allowed';
  exception when insufficient_privilege or check_violation or not_null_violation then null;
  end;
  raise notice 'T3 PASS guest sees only own 2 requests; direct insert blocked';
end $$;

-- ── T4: guest cannot transition requests ──
do $$ begin
  begin perform transition_request(current_setting('test.req1')::uuid, 'completed');
        raise exception 'T4 FAIL: guest transitioned';
  exception when insufficient_privilege then null; end;
  raise notice 'T4 PASS guest cannot change status';
end $$;

-- ── T5: another guest sees none of them ──
reset role; select set_config('request.jwt.claim.sub', :'guest2', false) \g /dev/null
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from service_requests where id in (current_setting('test.req1')::uuid, current_setting('test.req2')::uuid);
  if n <> 0 then raise exception 'T5 FAIL: guest2 sees % of guest1 requests', n; end if;
  raise notice 'T5 PASS guest2 cannot see guest1 requests (IDOR)';
end $$;

-- ── T6: housekeeping staff sees housekeeping only ──
reset role; select set_config('request.jwt.claim.sub', :'hk', false) \g /dev/null
set role authenticated;
do $$ declare n int; begin
  select count(*) into n from service_requests r join departments d on d.id = r.department_id where d.slug <> 'housekeeping';
  if n <> 0 then raise exception 'T6 FAIL: hk sees % non-hk requests', n; end if;
  if not exists (select 1 from service_requests where id = current_setting('test.req1')::uuid) then raise exception 'T6 FAIL: hk cannot see towel request'; end if;
  raise notice 'T6 PASS housekeeping staff scoped to own department';
end $$;

-- ── T7: staff accepts → assignment row + guest notification; internal note hidden from guest ──
do $$ declare r service_requests; begin
  r := transition_request(current_setting('test.req1')::uuid, 'in_progress', 'On my way', false);
  if r.first_response_at is null then raise exception 'T7 FAIL: no first response time'; end if;
  if not exists (select 1 from request_assignments where request_id = r.id and is_current) then raise exception 'T7 FAIL: no assignment'; end if;
  perform transition_request(r.id, 'on_hold', 'Linen room key missing', true);
  perform transition_request(r.id, 'in_progress', null, true);
  perform transition_request(r.id, 'completed', 'Delivered', false);
  raise notice 'T7 PASS staff accepted, worked, completed';
end $$;

-- ── T8: invalid transition rejected ──
do $$ begin
  begin perform transition_request(current_setting('test.req1')::uuid, 'queued');
        raise exception 'T8 FAIL: completed -> queued allowed';
  exception when invalid_parameter_value then null; end;
  raise notice 'T8 PASS invalid state transition rejected';
end $$;

-- ── T9: housekeeping staff cannot touch engineering request ──
do $$ begin
  begin perform transition_request(current_setting('test.req2')::uuid, 'in_progress');
        raise exception 'T9 FAIL: hk changed engineering request';
  exception when insufficient_privilege then null; end;
  raise notice 'T9 PASS cross-department change blocked';
end $$;

-- ── T10: guest sees public history + notifications, never internal notes ──
reset role; select set_config('request.jwt.claim.sub', :'guest', false) \g /dev/null
set role authenticated;
do $$ declare n_int int; n_pub int; n_notif int; begin
  select count(*) filter (where is_internal), count(*) filter (where not is_internal) into n_int, n_pub
  from request_status_history where request_id = current_setting('test.req1')::uuid;
  select count(*) into n_notif from notifications where request_id = current_setting('test.req1')::uuid;
  if n_int <> 0 then raise exception 'T10 FAIL: guest sees % internal notes', n_int; end if;
  if n_pub < 3 then raise exception 'T10 FAIL: guest sees only % public updates', n_pub; end if;
  if n_notif < 2 then raise exception 'T10 FAIL: % notifications', n_notif; end if;
  raise notice 'T10 PASS guest sees % public updates, 0 internal, % notifications', n_pub, n_notif;
end $$;

-- ── T11: guest cannot promote self to super admin ──
do $$ begin
  update users set is_super_admin = true where id = auth.uid();
  if (select is_super_admin from users where id = auth.uid()) then raise exception 'T11 FAIL: privilege escalation'; end if;
  raise notice 'T11 PASS self-promotion blocked';
exception when check_violation or insufficient_privilege then raise notice 'T11 PASS self-promotion blocked';
end $$;

-- ── T12: another hotel's admin sees nothing of Aurelia ──
reset role; select set_config('request.jwt.claim.sub', :'other', false) \g /dev/null
set role authenticated;
do $$ declare a int; b int; c int; d int; begin
  select count(*) into a from service_requests where hotel_id = '00000000-0000-4000-a000-000000000001';
  select count(*) into b from rooms where hotel_id = '00000000-0000-4000-a000-000000000001';
  select count(*) into c from guests where hotel_id = '00000000-0000-4000-a000-000000000001';
  select count(*) into d from hotel_knowledge where hotel_id = '00000000-0000-4000-a000-000000000001';
  if a + b + c + d <> 0 then raise exception 'T12 FAIL: cross-tenant leak % % % %', a, b, c, d; end if;
  raise notice 'T12 PASS tenant isolation (0 requests, rooms, guests, knowledge visible)';
end $$;

-- ── T13: manager sees the whole hotel, and analytics view respects RLS ──
reset role; select set_config('request.jwt.claim.sub', :'mgr', false) \g /dev/null
set role authenticated;
do $$ declare n int; m int; begin
  select count(*) into n from request_facts;
  select count(*) into m from request_facts where met_sla is not null and status = 'completed';
  if n < 240 then raise exception 'T13 FAIL: manager sees % facts', n; end if;
  raise notice 'T13 PASS manager sees % request facts (% completed)', n, m;
end $$;

-- ── T14: dept head can assign within dept, not across ──
reset role; select set_config('request.jwt.claim.sub', :'head', false) \g /dev/null
set role authenticated;
do $$ declare eng_staff uuid; begin
  select id into eng_staff from staff_profiles where title = 'Maintenance Technician';
  begin perform assign_request(current_setting('test.req2')::uuid, eng_staff);
        raise exception 'T14 FAIL: hk head assigned engineering request';
  exception when insufficient_privilege then null; end;
  raise notice 'T14 PASS dept head cannot assign outside department';
end $$;

reset role;
\echo 'ALL RLS TESTS PASSED'
