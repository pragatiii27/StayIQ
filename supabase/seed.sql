-- THE AURELIA GRAND — fictional demo hotel.
-- Run AFTER scripts/seed-demo-users.mjs has created the auth users (passwords come from env, never from this file).
-- Every name, phone and email here is fictional.

do $$
declare
  h uuid := '00000000-0000-4000-a000-000000000001';
  h2 uuid := '00000000-0000-4000-a000-000000000002';   -- second tenant, used to prove isolation
  f_g uuid; f_1 uuid; f_2 uuid; f_3 uuid; f_4 uuid; f_5 uuid; f_6 uuid; f_r uuid;
  d_hk uuid; d_eng uuid; d_fd uuid; d_rs uuid; d_con uuid;
  u_super uuid; u_admin uuid; u_mgr uuid; u_head uuid; u_hk uuid; u_eng uuid; u_guest uuid; u_guest2 uuid; u_other uuid;
  sp_head uuid; sp_hk uuid; sp_eng uuid;
  g1 uuid; g2 uuid; st1 uuid; st2 uuid; r402 uuid; r518 uuid;
  i int; fl uuid; lvl int;
begin
  select id into u_super  from auth.users where email = 'super@stayiq.demo';
  select id into u_admin  from auth.users where email = 'admin@aurelia.demo';
  select id into u_mgr    from auth.users where email = 'manager@aurelia.demo';
  select id into u_head   from auth.users where email = 'hk.head@aurelia.demo';
  select id into u_hk     from auth.users where email = 'hk.staff@aurelia.demo';
  select id into u_eng    from auth.users where email = 'eng.staff@aurelia.demo';
  select id into u_guest  from auth.users where email = 'guest@aurelia.demo';
  select id into u_guest2 from auth.users where email = 'guest2@aurelia.demo';
  select id into u_other  from auth.users where email = 'admin@harbourview.demo';
  if u_admin is null then raise exception 'Run scripts/seed-demo-users.mjs first'; end if;

  update users set is_super_admin = true where id = u_super;

  insert into hotels(id, slug, name, timezone, currency, address, phone, email)
  values (h, 'aurelia-grand', 'The Aurelia Grand', 'Asia/Kolkata', 'USD', '1 Meridian Terrace, Port Aurelia (fictional)', '+00 000 000 0000', 'stay@aurelia.demo'),
         (h2,'harbourview-demo','Harbourview Demo Hotel','UTC','USD','Fictional','+00 000 000 0001','hello@harbourview.demo')
  on conflict (id) do nothing;
  insert into subscriptions(hotel_id, plan, status, seats) values (h,'demo','active',50),(h2,'demo','active',5) on conflict do nothing;

  -- floors
  insert into floors(hotel_id, level, code, name) values
    (h,0,'G','Ground · Lobby & Arrival'),(h,1,'1','Dining'),(h,2,'2','Spa & Fitness'),(h,3,'3','Conference'),
    (h,4,'4','Deluxe Rooms'),(h,5,'5','Premier Rooms'),(h,6,'6','Suites'),(h,7,'R','Rooftop')
  on conflict do nothing;
  select id into f_g from floors where hotel_id=h and level=0;  select id into f_1 from floors where hotel_id=h and level=1;
  select id into f_2 from floors where hotel_id=h and level=2;  select id into f_3 from floors where hotel_id=h and level=3;
  select id into f_4 from floors where hotel_id=h and level=4;  select id into f_5 from floors where hotel_id=h and level=5;
  select id into f_6 from floors where hotel_id=h and level=6;  select id into f_r from floors where hotel_id=h and level=7;

  -- rooms: 4xx/5xx = 20 rooms each, 6xx = 8 suites
  foreach lvl in array array[4,5,6] loop
    select id into fl from floors where hotel_id=h and level=lvl;
    for i in 1..(case when lvl=6 then 8 else 20 end) loop
      insert into rooms(hotel_id, floor_id, number, room_type, max_guests, grid_x, grid_y, status)
      values (h, fl, lvl::text || lpad(i::text,2,'0'),
              case lvl when 4 then 'Deluxe King' when 5 then 'Premier City View' else 'Aurelia Suite' end,
              case when lvl=6 then 4 else 2 end,
              (i-1) % (case when lvl=6 then 4 else 10 end), (i-1) / (case when lvl=6 then 4 else 10 end),
              case when i % 3 = 0 then 'available' else 'occupied' end)
      on conflict do nothing;
    end loop;
  end loop;
  select id into r402 from rooms where hotel_id=h and number='402';
  select id into r518 from rooms where hotel_id=h and number='518';

  -- departments
  insert into departments(hotel_id, slug, name) values
    (h,'housekeeping','Housekeeping'),(h,'engineering','Engineering & Maintenance'),(h,'front-desk','Front Desk'),
    (h,'room-service','In-Room Dining'),(h,'concierge','Concierge'),
    (h2,'housekeeping','Housekeeping')
  on conflict do nothing;
  select id into d_hk  from departments where hotel_id=h and slug='housekeeping';
  select id into d_eng from departments where hotel_id=h and slug='engineering';
  select id into d_fd  from departments where hotel_id=h and slug='front-desk';
  select id into d_rs  from departments where hotel_id=h and slug='room-service';
  select id into d_con from departments where hotel_id=h and slug='concierge';

  -- staff
  insert into staff_profiles(hotel_id, user_id, role, department_id, title, is_on_shift) values
    (h, u_admin,'hotel_admin',null,'Director of Operations',true),
    (h, u_mgr,'hotel_manager',null,'General Manager',true),
    (h, u_head,'department_head',d_hk,'Executive Housekeeper',true),
    (h, u_hk,'staff',d_hk,'Room Attendant',true),
    (h, u_eng,'staff',d_eng,'Maintenance Technician',true),
    (h2,u_other,'hotel_admin',null,'Admin',true)
  on conflict do nothing;
  select id into sp_head from staff_profiles where hotel_id=h and user_id=u_head;
  select id into sp_hk   from staff_profiles where hotel_id=h and user_id=u_hk;
  select id into sp_eng  from staff_profiles where hotel_id=h and user_id=u_eng;

  -- amenities (grid coordinates feed the 3D map)
  insert into hotel_amenities(hotel_id, floor_id, slug, name, kind, description, opening_hours, location_hint, grid_x, grid_y, grid_w, grid_h) values
    (h,f_g,'lobby','Grand Lobby','lobby','Double-height marble lobby with live piano in the evenings.','{"daily":[["00:00","24:00"]]}','Ground floor, main entrance',0,0,6,3),
    (h,f_g,'reception','Reception','reception','Check-in, check-out and guest services.','{"daily":[["00:00","24:00"]]}','Ground floor, left of entrance',6,0,2,1),
    (h,f_g,'concierge-desk','Concierge Desk','concierge','Reservations, transport and local experiences.','{"daily":[["07:00","23:00"]]}','Ground floor, right of entrance',8,0,2,1),
    (h,f_1,'saffron-room','The Saffron Room','restaurant','All-day dining. Breakfast buffet and à la carte.','{"daily":[["06:30","10:30"],["12:00","15:00"],["19:00","23:00"]]}','Level 1, east wing',0,0,5,2),
    (h,f_1,'meridian-bar','Meridian Bar','bar','Cocktails and small plates.','{"daily":[["17:00","01:00"]]}','Level 1, west wing',5,0,3,2),
    (h,f_2,'solenne-spa','Solenne Spa','spa','Six treatment rooms, steam and sauna.','{"daily":[["09:00","21:00"]]}','Level 2',0,0,6,2),
    (h,f_2,'fitness','Fitness Studio','fitness','Cardio, free weights, yoga room.','{"daily":[["00:00","24:00"]]}','Level 2, by the lifts',6,0,4,2),
    (h,f_3,'atrium-hall','Atrium Hall','conference','Up to 220 theatre-style.','{"weekdays":[["08:00","20:00"]]}','Level 3',0,0,6,2),
    (h,f_3,'board-room','Board Room','conference','14-seat boardroom with video conferencing.','{"weekdays":[["08:00","20:00"]]}','Level 3',6,0,3,2),
    (h,f_r,'sky-pool','Sky Pool','pool','Heated rooftop infinity pool. Towels provided. Guests 16+ after 19:00.','{"daily":[["06:00","22:00"]]}','Rooftop',0,0,7,3),
    (h,f_g,'service-core','Service Core','service','Back-of-house: laundry, engineering, stores.','{}','Ground floor, rear',0,3,3,1)
  on conflict do nothing;
  update hotel_amenities set is_guest_visible = false where hotel_id=h and slug='service-core';

  -- requestable services (prices only where real; null = complimentary)
  insert into hotel_services(hotel_id, department_id, slug, name, category, description, price_cents) values
    (h,d_hk,'extra-towels','Extra towels','housekeeping','Delivered to your room.',null),
    (h,d_hk,'turndown','Turndown service','housekeeping','Evening turndown, 18:00–22:00.',null),
    (h,d_hk,'room-cleaning','Room cleaning','housekeeping','Full clean on request.',null),
    (h,d_hk,'laundry-standard','Laundry (next day)','laundry','Collected before 09:00, returned next day by 18:00.',null),
    (h,d_eng,'ac-check','Air-conditioning check','maintenance','Engineer visit.',null),
    (h,d_eng,'general-repair','General repair','maintenance','Anything not working in your room.',null),
    (h,d_rs,'breakfast-in-room','In-room breakfast','room_service','Continental or Indian breakfast, 06:30–11:00.',2800),
    (h,d_rs,'all-day-menu','All-day dining menu','room_service','24-hour in-room dining.',null),
    (h,d_con,'table-booking','Restaurant reservation','concierge','The Saffron Room or Meridian Bar.',null),
    (h,d_con,'airport-transfer','Airport transfer','transportation','Sedan, one way.',6500),
    (h,d_con,'spa-booking','Spa appointment','concierge','Treatments at Solenne Spa.',null),
    (h,d_fd,'late-checkout','Late check-out request','front_desk','Subject to availability, until 14:00.',null)
  on conflict do nothing;

  -- verified knowledge base
  insert into hotel_knowledge(hotel_id, topic, title, body, tags, verified_by, verified_at) values
    (h,'policy','Check-in and check-out times','Check-in is from 15:00. Check-out is by 11:00. Late check-out until 14:00 can be requested and depends on availability.','{checkin,checkout,late}',u_mgr,now()),
    (h,'amenity','Sky Pool hours','The rooftop Sky Pool is open daily 06:00–22:00. Towels are provided poolside. Guests under 16 must leave by 19:00.','{pool,swim,rooftop,hours}',u_mgr,now()),
    (h,'amenity','Solenne Spa hours','Solenne Spa on Level 2 is open daily 09:00–21:00. Bookings are made through the concierge or the guest app.','{spa,massage,hours,close}',u_mgr,now()),
    (h,'dining','The Saffron Room','Breakfast 06:30–10:30, lunch 12:00–15:00, dinner 19:00–23:00. Level 1, east wing. Reservations recommended for dinner.','{restaurant,breakfast,dinner,table,booking}',u_mgr,now()),
    (h,'dining','In-room breakfast','In-room breakfast is served 06:30–11:00. Price: 28.00 USD per guest. Order through the app or by asking the concierge.','{breakfast,room service,order,price}',u_mgr,now()),
    (h,'dining','Meridian Bar','Open daily 17:00–01:00 on Level 1, west wing.','{bar,drinks,cocktails}',u_mgr,now()),
    (h,'amenity','Fitness Studio','Open 24 hours on Level 2. Access with your room key.','{gym,fitness,workout}',u_mgr,now()),
    (h,'policy','Wi-Fi','Complimentary Wi-Fi throughout the hotel. Network: Aurelia-Guest. Sign in with your room number and surname.','{wifi,internet}',u_mgr,now()),
    (h,'transport','Airport transfer','Sedan airport transfer costs 65.00 USD one way. Book at least 4 hours ahead through the concierge.','{airport,taxi,transfer,car}',u_mgr,now()),
    (h,'policy','Laundry','Laundry collected before 09:00 is returned the next day by 18:00. Pricing is on the in-room laundry list.','{laundry,clothes,wash}',u_mgr,now());

  -- guests + stays
  insert into guests(hotel_id, user_id, full_name, email) values
    (h,u_guest,'Meera Kapoor','guest@aurelia.demo'),(h,u_guest2,'Daniel Okafor','guest2@aurelia.demo')
  on conflict do nothing;
  select id into g1 from guests where hotel_id=h and user_id=u_guest;
  select id into g2 from guests where hotel_id=h and user_id=u_guest2;
  insert into guest_stays(hotel_id, guest_id, room_id, check_in, check_out, status, adults, confirmation_code) values
    (h,g1,r402, now() - interval '1 day', now() + interval '3 days','active',2,'AUR-7Q4K2'),
    (h,g2,r518, now() - interval '2 days', now() + interval '1 day','active',1,'AUR-9M2X8')
  on conflict do nothing;
  select id into st1 from guest_stays where hotel_id=h and confirmation_code='AUR-7Q4K2';
  select id into st2 from guest_stays where hotel_id=h and confirmation_code='AUR-9M2X8';

  -- 30 days of operational history so analytics have real rows to compute from
  insert into service_requests(hotel_id, stay_id, room_id, department_id, category, priority, status, title, description, source,
                               routing, created_at, first_response_at, completed_at, sla_due_at)
  select h, null, (select id from rooms where hotel_id=h order by random() limit 1),
         dep.id, dep.cat::request_category,
         (array['low','normal','normal','normal','high','urgent'])[1 + (n % 6)]::request_priority,
         case when n % 11 = 0 then 'in_progress' when n % 13 = 0 then 'queued' else 'completed' end::request_status,
         dep.title, '', 'guest_portal', '{"applied_by":"seed"}',
         ts, ts + make_interval(mins => 3 + (n % 12)),
         case when n % 11 = 0 or n % 13 = 0 then null else ts + make_interval(mins => 15 + (n * 7 % 90)) end,
         ts + interval '60 minutes'
  from generate_series(1, 240) n
  cross join lateral (select now() - make_interval(days => (n % 30), hours => (n * 5 % 24)) as ts) t
  cross join lateral (
    select * from (values
      (d_hk,'housekeeping','Extra towels'),(d_hk,'housekeeping','Room cleaning'),(d_eng,'maintenance','AC not cooling'),
      (d_rs,'room_service','In-room breakfast'),(d_con,'concierge','Dinner reservation'),(d_hk,'laundry','Laundry pickup'),
      (d_eng,'maintenance','Shower drain slow'),(d_fd,'front_desk','Late check-out'))
    as v(id, cat, title) offset (n % 8) limit 1) dep;

  insert into request_status_history(hotel_id, request_id, from_status, to_status, note, created_at)
  select hotel_id, id, null, status, 'Seeded history', coalesce(completed_at, created_at) from service_requests where hotel_id = h;

  insert into feedback(hotel_id, stay_id, rating, comment) values (h, st2, 5, 'Fast towel delivery, lovely staff.');
end $$;
