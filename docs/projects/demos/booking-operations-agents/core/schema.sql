-- Booking desk schema. The rules live here, so no agent, bug or race can break them.
-- Every agent has its own database role, and may only run the functions granted to it at the end.

create table clock (at timestamptz);              -- empty = real time; a value = a practice clock
insert into clock values (null);
create function app_now() returns timestamptz language sql stable as
  $$ select coalesce((select at from clock), now()) $$;

create table desk (business text not null);          -- which example business this is (docs/core/business.js)
create table clinics (id int primary key, name text not null unique);
create table services (id text primary key, name text not null, minutes int not null, price_cents int not null, room_kind text not null);
create table staff (id int primary key, name text not null unique, clinic_id int not null references clinics);
create table staff_services (staff_id int references staff, service_id text references services, primary key (staff_id, service_id));
create table rooms (id int primary key, name text not null, clinic_id int not null references clinics, kind text not null);
create table shifts (staff_id int references staff, starts timestamptz not null, ends timestamptz not null, primary key (staff_id, starts), check (ends > starts));
create table customers (id int primary key, name text not null);
create table pets (id int primary key, customer_id int not null references customers, name text not null, kind text not null);

-- "Thing number 7, from minute a to minute b" as one number range, so that a plain
-- Postgres constraint can refuse overlaps without installing an extension.
create function span(thing int, a timestamptz, b timestamptz) returns int8range language sql immutable as $$
  select int8range(thing * 100000000::bigint + (extract(epoch from a) / 60)::bigint,
                   thing * 100000000::bigint + (extract(epoch from b) / 60)::bigint) $$;

create table bookings (
  id int generated always as identity primary key,
  pet_id int not null references pets,
  service_id text not null references services,
  staff_id int not null references staff,
  room_id int not null references rooms,
  starts timestamptz not null,
  ends timestamptz not null,
  status text not null check (status in ('held','booked','arrived','cancelled','no_show','released')),
  hold_until timestamptz,
  cancelled_at timestamptz,
  cancelled_by text check (cancelled_by in ('customer','clinic')),
  request_key text unique,                        -- the same request can never book twice
  staff_span int8range generated always as (span(staff_id, starts, ends)) stored,
  room_span  int8range generated always as (span(room_id, starts, ends)) stored,
  pet_span   int8range generated always as (span(pet_id, starts, ends)) stored,
  check (ends > starts),
  check ((status = 'held') = (hold_until is not null)),
  constraint staff_twice exclude using gist (staff_span with &&) where (status in ('held','booked','arrived')),
  constraint room_twice  exclude using gist (room_span with &&)  where (status in ('held','booked','arrived')),
  constraint pet_twice   exclude using gist (pet_span with &&)   where (status in ('held','booked','arrived'))
);
create index on bookings (pet_id);
create index on bookings (starts);

create function check_booking() returns trigger language plpgsql as $$
begin
  if new.status not in ('held','booked','arrived') then return new; end if;
  if tg_op = 'UPDATE' and (new.staff_id, new.room_id, new.starts, new.ends, new.service_id)
     = (old.staff_id, old.room_id, old.starts, old.ends, old.service_id) then return new; end if;
  if not exists (select 1 from staff_services x where x.staff_id = new.staff_id and x.service_id = new.service_id) then
    raise exception 'this person does not do this service' using errcode = 'check_violation'; end if;
  if not exists (select 1 from rooms r join staff s on s.clinic_id = r.clinic_id join services v on v.room_kind = r.kind
                 where r.id = new.room_id and s.id = new.staff_id and v.id = new.service_id
                   and new.ends = new.starts + make_interval(mins => v.minutes)) then
    raise exception 'wrong room or length' using errcode = 'check_violation'; end if;
  if not exists (select 1 from shifts h where h.staff_id = new.staff_id and h.starts <= new.starts and h.ends >= new.ends) then
    raise exception 'outside working hours' using errcode = 'check_violation'; end if;
  return new;
end $$;
create trigger check_booking before insert or update on bookings for each row execute function check_booking();

-- Practice money only: nothing here talks to a bank.
create table ledger (
  id int generated always as identity primary key,
  booking_id int not null references bookings,
  kind text not null check (kind in ('payment','refund')),
  cents int not null check (cents > 0),
  key text not null unique,
  at timestamptz not null default app_now()
);
create function check_refund() returns trigger language plpgsql as $$
declare paid int; back int;
begin
  perform 1 from bookings where id = new.booking_id for update;
  select coalesce(sum(cents) filter (where kind = 'payment'), 0), coalesce(sum(cents) filter (where kind = 'refund'), 0)
    into paid, back from ledger where booking_id = new.booking_id;
  if new.kind = 'refund' and back + new.cents > paid then
    raise exception 'refund is more than was paid' using errcode = 'check_violation'; end if;
  return new;
end $$;
create trigger check_refund before insert on ledger for each row execute function check_refund();

create table waitlist (
  id int generated always as identity primary key,
  pet_id int not null references pets,
  service_id text not null references services,
  staff_id int references staff,
  clinic_id int references clinics,
  from_day date not null, to_day date not null,
  earliest time not null default '00:00', latest time not null default '23:59',   -- of the start
  days int[],                                      -- 1 = Monday; empty = any day
  swap_booking int references bookings,            -- wants to move this booking, not add one
  status text not null default 'waiting' check (status in ('waiting','booked','left')),
  joined_at timestamptz not null default clock_timestamp(),
  request_key text unique,
  check (to_day >= from_day)
);
create table offers (
  id int generated always as identity primary key,
  waitlist_id int not null references waitlist,
  booking_id int not null unique references bookings,
  staff_id int not null, starts timestamptz not null,
  status text not null default 'open' check (status in ('open','accepted','declined','expired'))
);
create unique index one_open_offer on offers (waitlist_id) where status = 'open';

create table approvals (
  id int generated always as identity primary key,
  kind text not null check (kind in ('refund','handover')),
  urgent boolean not null default false,
  customer_id int not null references customers,
  booking_id int references bookings,
  cents int,
  reason text not null,
  status text not null default 'waiting' check (status in ('waiting','approved','refused')),
  decided_by text,
  key text not null unique,
  at timestamptz not null default app_now()
);
create table events (                              -- how one agent leaves work for another
  id int generated always as identity primary key,
  kind text not null check (kind in ('slot_freed','refund_due')),
  booking_id int, staff_id int, day date,
  done boolean not null default false
);
create index on events (kind, id) where not done;
create table messages (
  id int generated always as identity primary key,
  customer_id int not null references customers,
  direction text not null check (direction in ('in','out')),
  agent text, body text not null,
  status text not null default 'done' check (status in ('new','working','done')),
  lease_until timestamptz,
  tries int not null default 0,
  key text unique,
  at timestamptz not null default app_now()
);
create index on messages (customer_id, id);
create table audit (
  id int generated always as identity primary key,
  agent text not null, booking_id int, change text not null, at timestamptz not null default app_now()
);
create function who() returns text language sql stable as
  $$ select case when current_setting('role') in ('none','') then 'setup' else replace(current_setting('role'), 'agent_', '') end $$;
create function log_booking() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    insert into audit (agent, booking_id, change) values (who(), new.id, new.status);
  elsif old.status <> new.status then
    insert into audit (agent, booking_id, change) values (who(), new.id, old.status || ' to ' || new.status);
  elsif (old.starts, old.staff_id) <> (new.starts, new.staff_id) then
    insert into audit (agent, booking_id, change) values (who(), new.id, 'moved from ' || to_char(old.starts, 'Dy DD Mon HH24:MI'));
  end if;
  return new;
end $$;
create trigger log_booking after insert or update on bookings for each row execute function log_booking();

-- ---------------------------------------------------------------- shared helpers (no agent may call these)

create function when_text(t timestamptz) returns text language sql stable as
  $$ select to_char(t, 'FMDay FMDD FMMonth') || ' at ' || to_char(t, 'FMHH12:MI') || case when extract(hour from t) < 12 then 'am' else 'pm' end $$;
create function dollars(c int) returns text language sql immutable as
  $$ select '$' || case when c % 100 = 0 then (c / 100)::text else to_char(c / 100.0, 'FM999990.00') end $$;
create function tell(p_customer int, p_agent text, p_body text, p_key text) returns void language sql as $$
  insert into messages (customer_id, direction, agent, body, key) values (p_customer, 'out', p_agent, p_body, p_key) on conflict (key) do nothing $$;

-- One clinic-day changes at a time. This only avoids deadlocks: the constraints above are what stop double bookings.
create function lock_day(p_staff int, p_at timestamptz) returns void language sql as
  $$ select pg_advisory_xact_lock((select clinic_id from staff where id = p_staff), (p_at::date - date '2000-01-01')) $$;

create function card(p_id int) returns jsonb language sql stable as $$
  select jsonb_build_object('id', b.id, 'pet', p.name, 'customer_id', p.customer_id, 'service', v.name, 'service_id', v.id, 'vet', s.name,
    'clinic', c.name, 'start', to_char(b.starts, 'YYYY-MM-DD HH24:MI'), 'when', when_text(b.starts), 'status', b.status, 'price', dollars(v.price_cents))
  from bookings b join pets p on p.id = b.pet_id join services v on v.id = b.service_id
  join staff s on s.id = b.staff_id join clinics c on c.id = s.clinic_id where b.id = p_id $$;

create function release_holds() returns void language plpgsql as $$
declare o record;
begin
  for o in select b.id, b.staff_id, b.starts, f.id as offer, w.id as wid, p.customer_id from bookings b
           join pets p on p.id = b.pet_id
           left join offers f on f.booking_id = b.id and f.status = 'open' left join waitlist w on w.id = f.waitlist_id
           where b.status = 'held' and b.hold_until <= app_now() for update of b skip locked loop
    update bookings set status = 'released', hold_until = null where id = o.id;
    if o.offer is not null then
      update offers set status = 'expired' where id = o.offer;
      perform tell(o.customer_id, 'waitlist', 'The time we held for you, ' || when_text(o.starts) || ', has gone to the next person. You are still on the waitlist.', 'offer-expired:' || o.offer);
    end if;
    insert into events (kind, staff_id, day) values ('slot_freed', o.staff_id, o.starts::date);
  end loop;
end $$;

create function place(p_pet int, p_service text, p_staff int, p_start timestamptz, p_key text, p_hold timestamptz) returns jsonb language plpgsql as $$
declare r record; v services; c text; new_id int;
begin
  select * into v from services where id = p_service;
  perform lock_day(p_staff, p_start);
  for r in select m.id from rooms m join staff s on s.clinic_id = m.clinic_id where s.id = p_staff and m.kind = v.room_kind order by m.id loop
    begin
      insert into bookings (pet_id, service_id, staff_id, room_id, starts, ends, status, hold_until, request_key)
      values (p_pet, p_service, p_staff, r.id, p_start, p_start + make_interval(mins => v.minutes),
              case when p_hold is null then 'booked' else 'held' end, p_hold, p_key) returning id into new_id;
      return jsonb_build_object('ok', true, 'id', new_id);
    exception
      when exclusion_violation then
        get stacked diagnostics c = constraint_name;
        if c = 'pet_twice' then return jsonb_build_object('ok', false, 'why', 'pet_busy'); end if;
        if c = 'staff_twice' then return jsonb_build_object('ok', false, 'why', 'taken'); end if;
      when check_violation then return jsonb_build_object('ok', false, 'why', 'not_offered');
    end;
  end loop;
  return jsonb_build_object('ok', false, 'why', 'taken');
end $$;

-- Every free start time for a service, on the half hour.
create function free_times(p_service text, p_from timestamptz, p_to timestamptz, p_staff int, p_clinic int,
  p_earliest time, p_latest time, p_days int[], p_pet int, p_limit int)
returns table (staff_id int, starts timestamptz) language sql stable as $$
  select h.staff_id, g.t from services v
  join staff_services x on x.service_id = v.id join staff s on s.id = x.staff_id
  join shifts h on h.staff_id = s.id and h.ends > p_from and h.starts < p_to
  cross join lateral generate_series(h.starts, h.ends - make_interval(mins => v.minutes), interval '30 minutes') g(t)
  where v.id = p_service and (p_staff is null or s.id = p_staff) and (p_clinic is null or s.clinic_id = p_clinic)
    and g.t >= p_from and g.t < p_to and g.t > app_now()
    and g.t::time between coalesce(p_earliest, '00:00') and coalesce(p_latest, '23:59')
    and (p_days is null or cardinality(p_days) = 0 or extract(isodow from g.t)::int = any (p_days))
    and not exists (select 1 from bookings b where b.status in ('held','booked','arrived') and (b.status <> 'held' or b.hold_until > app_now())
      and b.staff_span && span(s.id, g.t, g.t + make_interval(mins => v.minutes)))
    and (p_pet is null or not exists (select 1 from bookings b where b.status in ('held','booked','arrived')
      and b.pet_span && span(p_pet, g.t, g.t + make_interval(mins => v.minutes))))
    and exists (select 1 from rooms m where m.clinic_id = s.clinic_id and m.kind = v.room_kind
      and not exists (select 1 from bookings b where b.status in ('held','booked','arrived') and (b.status <> 'held' or b.hold_until > app_now())
        and b.room_span && span(m.id, g.t, g.t + make_interval(mins => v.minutes))))
  order by g.t, s.id limit p_limit $$;

-- ---------------------------------------------------------------- what the agents may do

create function find_times(p_customer int, p_service text, p_from date, p_to date, p_staff int, p_clinic int, p_earliest time, p_latest time) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('vet', s.name, 'staff_id', s.id, 'clinic', c.name,
    'start', to_char(f.starts, 'YYYY-MM-DD HH24:MI'), 'when', when_text(f.starts)) order by f.starts, s.id), '[]')
  from free_times(p_service, p_from::timestamptz, (p_to + 1)::timestamptz, p_staff, p_clinic, p_earliest, p_latest, null, null, 60) f
  join staff s on s.id = f.staff_id join clinics c on c.id = s.clinic_id $$;

create function customer_file(p_customer int) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', (select name from customers where id = p_customer),
    'pets', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name, 'kind', kind) order by id), '[]') from pets where customer_id = p_customer),
    'bookings', (select coalesce(jsonb_agg(card(b.id) order by b.starts), '[]') from bookings b join pets p on p.id = b.pet_id
       where p.customer_id = p_customer and b.status in ('booked','arrived','cancelled','no_show') and b.starts > app_now() - interval '14 days'),
    'offer', (select card(f.booking_id) from offers f join waitlist w on w.id = f.waitlist_id join pets p on p.id = w.pet_id
       where p.customer_id = p_customer and f.status = 'open' order by f.id desc limit 1),
    'waiting', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'pet', p.name, 'service', w.service_id) order by w.id), '[]')
       from waitlist w join pets p on p.id = w.pet_id where p.customer_id = p_customer and w.status = 'waiting')) $$;

create function book(p_customer int, p_pet int, p_service text, p_staff int, p_start timestamptz, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r jsonb; b bookings;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));   -- two workers on one message take turns
  select * into b from bookings where request_key = p_key;
  if found then return jsonb_build_object('ok', true, 'again', true, 'booking', card(b.id)); end if;
  if not exists (select 1 from pets where id = p_pet and customer_id = p_customer) then return jsonb_build_object('ok', false, 'why', 'not_yours'); end if;
  if p_start <= app_now() then return jsonb_build_object('ok', false, 'why', 'past'); end if;
  if (select count(*) from bookings x join pets p on p.id = x.pet_id where p.customer_id = p_customer and x.status = 'no_show'
      and x.starts > app_now() - interval '1 year') >= 2 then return jsonb_build_object('ok', false, 'why', 'needs_staff', 'note', 'two missed visits in a year'); end if;
  perform release_holds();
  r := place(p_pet, p_service, p_staff, p_start, p_key, null);
  if not (r->>'ok')::boolean then return r; end if;
  insert into ledger (booking_id, kind, cents, key) select (r->>'id')::int, 'payment', price_cents, 'pay:' || (r->>'id') from services where id = p_service;
  return jsonb_build_object('ok', true, 'booking', card((r->>'id')::int));
end $$;

create function move_to(p_booking int, p_staff int, p_start timestamptz) returns jsonb language plpgsql as $$
declare b bookings; v services; r record; c text;
begin
  select * into b from bookings where id = p_booking;
  if b.starts < p_start then perform lock_day(b.staff_id, b.starts); perform lock_day(p_staff, p_start);
  else perform lock_day(p_staff, p_start); perform lock_day(b.staff_id, b.starts); end if;
  select * into b from bookings where id = p_booking for update;
  select * into v from services where id = b.service_id;
  if b.status <> 'booked' then return jsonb_build_object('ok', false, 'why', 'not_active'); end if;
  for r in select m.id from rooms m join staff s on s.clinic_id = m.clinic_id where s.id = p_staff and m.kind = v.room_kind order by m.id loop
    begin
      update bookings set staff_id = p_staff, room_id = r.id, starts = p_start, ends = p_start + make_interval(mins => v.minutes) where id = b.id;
      insert into events (kind, staff_id, day) values ('slot_freed', b.staff_id, b.starts::date);
      return jsonb_build_object('ok', true, 'from', when_text(b.starts), 'booking', card(b.id));
    exception
      when exclusion_violation then get stacked diagnostics c = constraint_name;
        if c = 'pet_twice' then return jsonb_build_object('ok', false, 'why', 'pet_busy'); end if;
        if c = 'staff_twice' then return jsonb_build_object('ok', false, 'why', 'taken'); end if;
      when check_violation then return jsonb_build_object('ok', false, 'why', 'not_offered');
    end;
  end loop;
  return jsonb_build_object('ok', false, 'why', 'taken');
end $$;

create function move_booking(p_customer int, p_booking int, p_staff int, p_start timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select x.* into b from bookings x join pets p on p.id = x.pet_id where x.id = p_booking and p.customer_id = p_customer;
  if not found then return jsonb_build_object('ok', false, 'why', 'not_yours'); end if;
  if b.status <> 'booked' then return jsonb_build_object('ok', false, 'why', 'not_active'); end if;
  if b.staff_id = p_staff and b.starts = p_start then return jsonb_build_object('ok', true, 'again', true, 'booking', card(b.id)); end if;
  if p_start <= app_now() then return jsonb_build_object('ok', false, 'why', 'past'); end if;
  if b.starts < app_now() + interval '2 hours' then return jsonb_build_object('ok', false, 'why', 'needs_staff', 'note', 'less than 2 hours before the visit'); end if;
  perform release_holds();
  return move_to(p_booking, p_staff, p_start);
end $$;

create function cancel_booking(p_customer int, p_booking int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b bookings;
begin
  select x.* into b from bookings x join pets p on p.id = x.pet_id where x.id = p_booking and p.customer_id = p_customer for update of x;
  if not found then return jsonb_build_object('ok', false, 'why', 'not_yours'); end if;
  if b.status = 'cancelled' then return jsonb_build_object('ok', true, 'again', true, 'booking', card(b.id)); end if;
  if b.status <> 'booked' or b.starts <= app_now() then return jsonb_build_object('ok', false, 'why', 'not_active'); end if;
  update bookings set status = 'cancelled', cancelled_at = app_now(), cancelled_by = 'customer' where id = b.id;
  update waitlist set status = 'left' where swap_booking = b.id and status = 'waiting';
  insert into events (kind, booking_id) values ('refund_due', b.id);
  insert into events (kind, staff_id, day) values ('slot_freed', b.staff_id, b.starts::date);
  return jsonb_build_object('ok', true, 'booking', card(b.id));
end $$;

create function join_waitlist(p_customer int, p_pet int, p_service text, p_staff int, p_clinic int, p_from date, p_to date,
  p_earliest time, p_latest time, p_days int[], p_swap int, p_key text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare w waitlist;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_key, 0));   -- two workers on one message take turns
  select * into w from waitlist where request_key = p_key;
  if found then return jsonb_build_object('ok', true, 'again', true, 'waitlist_id', w.id); end if;
  if not exists (select 1 from pets where id = p_pet and customer_id = p_customer) then return jsonb_build_object('ok', false, 'why', 'not_yours'); end if;
  if p_swap is not null and not exists (select 1 from bookings b where b.id = p_swap and b.pet_id = p_pet and b.service_id = p_service and b.status = 'booked') then
    return jsonb_build_object('ok', false, 'why', 'not_active'); end if;
  insert into waitlist (pet_id, service_id, staff_id, clinic_id, from_day, to_day, earliest, latest, days, swap_booking, request_key)
  values (p_pet, p_service, p_staff, p_clinic, greatest(p_from, app_now()::date), greatest(p_to, app_now()::date), coalesce(p_earliest, '00:00'), coalesce(p_latest, '23:59'), p_days, p_swap, p_key) returning * into w;
  return jsonb_build_object('ok', true, 'waitlist_id', w.id, 'position', (select count(*) from waitlist x where x.status = 'waiting' and x.service_id = p_service and x.id <= w.id));
end $$;

create function leave_waitlist(p_customer int) returns jsonb language plpgsql security definer set search_path = public as $$
declare n int;
begin
  perform answer_offer(p_customer, false);
  update waitlist w set status = 'left' from pets p where p.id = w.pet_id and p.customer_id = p_customer and w.status = 'waiting';
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n > 0, 'why', 'not_waiting');
end $$;

create function answer_offer(p_customer int, p_yes boolean) returns jsonb language plpgsql security definer set search_path = public as $$
declare f offers; w waitlist; b bookings; r jsonb;
begin
  select o.* into f from offers o join waitlist x on x.id = o.waitlist_id join pets p on p.id = x.pet_id
    where p.customer_id = p_customer and o.status = 'open' order by o.id desc limit 1 for update of o;
  if not found then return jsonb_build_object('ok', false, 'why', 'no_offer'); end if;
  select * into b from bookings where id = f.booking_id for update;
  select * into w from waitlist where id = f.waitlist_id for update;
  if b.status <> 'held' or b.hold_until <= app_now() then
    perform release_holds();
    return jsonb_build_object('ok', false, 'why', 'offer_expired'); end if;
  if not p_yes then
    update bookings set status = 'released', hold_until = null where id = b.id;
    update offers set status = 'declined' where id = f.id;
    insert into events (kind, staff_id, day) values ('slot_freed', b.staff_id, b.starts::date);
    return jsonb_build_object('ok', true, 'declined', true, 'booking', card(b.id));
  end if;
  update offers set status = 'accepted' where id = f.id;
  update waitlist set status = 'booked' where id = w.id;
  if w.swap_booking is not null then             -- give up the old time and take the new one in the same instant
    update bookings set status = 'released', hold_until = null where id = b.id;
    r := move_to(w.swap_booking, b.staff_id, b.starts);
    if not (r->>'ok')::boolean then raise exception 'swap failed: %', r->>'why'; end if;
    return r;
  end if;
  update bookings set status = 'booked', hold_until = null where id = b.id;
  insert into ledger (booking_id, kind, cents, key) select b.id, 'payment', price_cents, 'pay:' || b.id from services where id = b.service_id;
  return jsonb_build_object('ok', true, 'booking', card(b.id));
end $$;

-- Waitlist agent: a time opened up, so hold it for the first person it suits. One event, one transaction.
create function waitlist_work() returns boolean language plpgsql security definer set search_path = public as $$
declare e events; w record; t record; r jsonb; fid int; til timestamptz;
begin
  perform pg_advisory_xact_lock(7232);           -- one at a time, so the queue stays fair and no one gets two offers
  select * into e from events where kind = 'slot_freed' and not done order by id limit 1 for update skip locked;
  if not found then return false; end if;
  update events set done = true where id = e.id;
  for w in select q.*, p.customer_id from waitlist q join pets p on p.id = q.pet_id where q.status = 'waiting' and e.day between q.from_day and q.to_day
           and (q.staff_id is null or q.staff_id = e.staff_id)
           and not exists (select 1 from offers o where o.waitlist_id = q.id and o.status = 'open')
           order by q.joined_at, q.id for update of q skip locked loop
    select f.* into t from free_times(w.service_id, greatest(e.day::timestamptz, app_now() + interval '1 hour'), (e.day + 1)::timestamptz, e.staff_id, w.clinic_id,
        w.earliest, w.latest, w.days, case when w.swap_booking is null then w.pet_id end, 60) f
      where not exists (select 1 from offers o where o.waitlist_id = w.id and o.staff_id = f.staff_id and o.starts = f.starts)   -- never offer the same time twice
        and (w.swap_booking is null or f.starts < (select starts from bookings where id = w.swap_booking))
      order by f.starts limit 1;
    if not found then continue; end if;
    til := app_now() + interval '30 minutes';
    r := place(w.pet_id, w.service_id, t.staff_id, t.starts, null, til);
    if not (r->>'ok')::boolean then continue; end if;
    insert into offers (waitlist_id, booking_id, staff_id, starts) values (w.id, (r->>'id')::int, t.staff_id, t.starts) returning id into fid;
    perform tell(w.customer_id, 'waitlist', 'A time has opened up: ' || lower(card((r->>'id')::int)->>'service') || ' for ' || (card((r->>'id')::int)->>'pet') || ' with ' || (card((r->>'id')::int)->>'vet') || ', '
      || when_text(t.starts) || ' at ' || (card((r->>'id')::int)->>'clinic') || '. We are holding it for you until ' || to_char(til, 'FMHH12:MI') || case when extract(hour from til) < 12 then 'am' else 'pm' end || '. Would you like it?', 'offer:' || fid);
  end loop;
  return true;
end $$;

-- Refunds agent: 24 hours' notice or more, all of it; 2 hours or more, half; later, none. Over $150 a person decides.
create function refund_work() returns boolean language plpgsql security definer set search_path = public as $$
declare e events; b bookings; paid int; due int; cust int; notice interval; c jsonb;
begin
  select * into e from events where kind = 'refund_due' and not done order by id limit 1 for update skip locked;
  if not found then return false; end if;
  update events set done = true where id = e.id;
  select * into b from bookings where id = e.booking_id;
  c := card(b.id); cust := (c->>'customer_id')::int; notice := b.starts - b.cancelled_at;
  select coalesce(sum(cents), 0) into paid from ledger where booking_id = b.id and kind = 'payment';
  due := case when b.cancelled_by = 'clinic' or notice >= interval '24 hours' then paid when notice >= interval '2 hours' then paid / 2 else 0 end;
  if due = 0 then
    perform tell(cust, 'refunds', 'Because ' || (c->>'pet') || '''s visit was cancelled less than 2 hours before it started, there is no refund. If something serious happened, tell us and a person will look at it.', 'refund-note:' || b.id);
  elsif due > 15000 then
    insert into approvals (kind, customer_id, booking_id, cents, reason, key) values ('refund', cust, b.id, due, 'Refund over $150', 'refund:' || b.id) on conflict (key) do nothing;
    perform tell(cust, 'refunds', 'Your refund of ' || dollars(due) || ' for ' || (c->>'pet') || '''s visit needs a quick check by our staff. We will tell you when it is done.', 'refund-note:' || b.id);
  else
    insert into ledger (booking_id, kind, cents, key) values (b.id, 'refund', due, 'refund:' || b.id) on conflict (key) do nothing;
    perform tell(cust, 'refunds', 'We have refunded ' || dollars(due) || ' for ' || (c->>'pet') || '''s cancelled visit' || case when due < paid then ', half the price, because it was less than 24 hours before the visit' else '' end || '.', 'refund-note:' || b.id);
  end if;
  return true;
end $$;

create function ask_exception(p_customer int, p_booking int, p_reason text) returns jsonb language plpgsql security definer set search_path = public as $$
declare b bookings; left_over int; n int;
begin
  select x.* into b from bookings x join pets p on p.id = x.pet_id where x.id = p_booking and p.customer_id = p_customer;
  if not found then return jsonb_build_object('ok', false, 'why', 'not_yours'); end if;
  if b.status not in ('cancelled','no_show') then return jsonb_build_object('ok', false, 'why', 'not_cancelled'); end if;
  select coalesce(sum(case kind when 'payment' then cents else -cents end), 0) into left_over from ledger where booking_id = b.id;
  if left_over <= 0 then return jsonb_build_object('ok', false, 'why', 'already_refunded'); end if;
  insert into approvals (kind, customer_id, booking_id, cents, reason, key) values ('refund', p_customer, b.id, left_over, left(p_reason, 300), 'exception:' || b.id) on conflict (key) do nothing;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'again', n = 0, 'booking', card(b.id), 'amount', dollars(left_over));
end $$;

create function refund_status(p_customer int, p_booking int) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce((select jsonb_build_object('ok', true, 'booking', card(b.id),
    'paid', dollars(coalesce((select sum(cents) from ledger where booking_id = b.id and kind = 'payment'), 0)::int),
    'refunded', dollars(coalesce((select sum(cents) from ledger where booking_id = b.id and kind = 'refund'), 0)::int),
    'waiting_for_staff', exists (select 1 from approvals a where a.booking_id = b.id and a.status = 'waiting'))
    from bookings b join pets p on p.id = b.pet_id where b.id = p_booking and p.customer_id = p_customer), jsonb_build_object('ok', false, 'why', 'not_yours')) $$;

-- No-show agent: a reminder the day before, and a fair close when nobody came.
create function noshow_work() returns int language plpgsql security definer set search_path = public as $$
declare b record; n int := 0; misses int; c jsonb;
begin
  for b in select x.id, x.starts, p.customer_id from bookings x join pets p on p.id = x.pet_id where x.status = 'booked'
      and x.starts > app_now() and x.starts <= app_now() + interval '24 hours'
      and not exists (select 1 from messages m where m.key = 'remind:' || x.id || ':' || extract(epoch from x.starts)::bigint) loop
    c := card(b.id);
    perform tell(b.customer_id, 'noshow', 'Reminder: ' || (c->>'pet') || ' is due ' || (c->>'when') || ' with ' || (c->>'vet') || ' at ' || (c->>'clinic') || '. Reply if you need to move or cancel.', 'remind:' || b.id || ':' || extract(epoch from b.starts)::bigint);
    n := n + 1;
  end loop;
  for b in select x.id, p.customer_id from bookings x join pets p on p.id = x.pet_id where x.status = 'booked' and x.starts + interval '15 minutes' <= app_now() for update of x skip locked loop
    update bookings set status = 'no_show' where id = b.id;
    c := card(b.id);
    select count(*) into misses from bookings x join pets p on p.id = x.pet_id where p.customer_id = b.customer_id and x.status = 'no_show' and x.starts > app_now() - interval '1 year';
    perform tell(b.customer_id, 'noshow', 'We missed you and ' || (c->>'pet') || ' today. Missed visits are not refunded, but if something went wrong, reply and a person will look at it.'
      || case when misses >= 2 then ' As this is your second missed visit in a year, please ring us for your next booking.' else ' Reply any time to book again.' end, 'missed:' || b.id);
    n := n + 1;
  end loop;
  perform release_holds();
  return n;
end $$;

-- Front desk: take the next message, never two at once for one customer.
create function receive(p_customer int, p_body text, p_key text) returns int language sql security definer set search_path = public as $$
  insert into messages (customer_id, direction, body, status, key) values (p_customer, 'in', left(p_body, 1000), 'new', p_key)
  on conflict (key) do update set key = excluded.key returning id $$;
create function next_message() returns jsonb language plpgsql security definer set search_path = public as $$
declare m messages;
begin
  select * into m from messages x where direction = 'in' and (status = 'new' or (status = 'working' and lease_until < clock_timestamp()))
    and not exists (select 1 from messages y where y.customer_id = x.customer_id and y.direction = 'in' and y.id < x.id and y.status <> 'done')
    order by id limit 1 for update skip locked;
  if not found then return null; end if;
  update messages set status = 'working', tries = tries + 1, lease_until = clock_timestamp() + interval '5 minutes' where id = m.id;
  return jsonb_build_object('id', m.id, 'customer_id', m.customer_id, 'body', m.body, 'tries', m.tries + 1, 'history',
    (select coalesce(jsonb_agg(jsonb_build_object('from', case h.direction when 'in' then 'customer' else 'clinic' end, 'agent', h.agent, 'text', h.body) order by h.id), '[]')
     from (select * from messages where customer_id = m.customer_id and id < m.id and at > app_now() - interval '3 days' order by id desc limit 6) h));
end $$;
create function finish_message(p_id int, p_agent text, p_reply text) returns void language plpgsql security definer set search_path = public as $$
declare c int;
begin
  update messages set status = 'done', lease_until = null where id = p_id and direction = 'in' and status = 'working' returning customer_id into c;
  if found and p_reply <> '' then perform tell(c, p_agent, p_reply, 'reply:' || p_id); end if;
end $$;
create function try_later(p_id int) returns void language sql security definer set search_path = public as $$
  update messages set lease_until = clock_timestamp() + interval '20 seconds' where id = p_id and status = 'working' $$;
create function hand_over(p_customer int, p_reason text, p_urgent boolean, p_key text) returns jsonb language sql security definer set search_path = public as $$
  with x as (insert into approvals (kind, urgent, customer_id, reason, key) values ('handover', p_urgent, p_customer, left(p_reason, 300), p_key) on conflict (key) do nothing)
  select jsonb_build_object('ok', true) $$;

-- Staff: the only role that can approve, check in, or cancel for the clinic.
create function decide(p_id int, p_yes boolean, p_who text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a approvals;
begin
  select * into a from approvals where id = p_id for update;
  if a.status is distinct from 'waiting' then return jsonb_build_object('ok', false, 'why', 'already_decided'); end if;
  update approvals set status = case when p_yes then 'approved' else 'refused' end, decided_by = p_who where id = p_id;
  if a.kind = 'refund' then
    if p_yes then insert into ledger (booking_id, kind, cents, key) values (a.booking_id, 'refund', a.cents, a.key) on conflict (key) do nothing; end if;
    perform tell(a.customer_id, 'staff', case when p_yes then 'Our staff have approved your refund of ' || dollars(a.cents) || '.' else 'Our staff looked at your refund request and could not approve it. Ring us if you want to talk about it.' end, 'decided:' || a.id);
  end if;
  return jsonb_build_object('ok', true);
end $$;
create function check_in(p_booking int) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'arrived' where id = p_booking and status = 'booked';
  return jsonb_build_object('ok', found);
end $$;
-- The clinic cancels because the person can't be there, so the time also leaves their working hours.
create function clinic_cancel(p_booking int) returns jsonb language plpgsql security definer set search_path = public as $$
declare b bookings; h shifts;
begin
  update bookings set status = 'cancelled', cancelled_at = app_now(), cancelled_by = 'clinic' where id = p_booking and status = 'booked' returning * into b;
  if not found then return jsonb_build_object('ok', false, 'why', 'not_active'); end if;
  delete from shifts where staff_id = b.staff_id and starts <= b.starts and ends >= b.ends returning * into h;
  insert into shifts select h.staff_id, x.a, x.b from (values (h.starts, b.starts), (b.ends, h.ends)) x(a, b) where x.a < x.b;
  insert into events (kind, booking_id) values ('refund_due', b.id);
  perform tell((card(b.id)->>'customer_id')::int, 'staff', 'We are sorry, we have to cancel ' || (card(b.id)->>'pet') || '''s visit on ' || when_text(b.starts) || '. Reply with a day that suits and we will find you another time.', 'clinic-cancel:' || b.id);
  return jsonb_build_object('ok', true);
end $$;
create function board(p_from date, p_to date) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('now', to_char(app_now(), 'YYYY-MM-DD HH24:MI'), 'business', (select business from desk),
    'people', (select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'pets', (select string_agg(name, ', ' order by id) from pets where customer_id = k.id)) order by k.id) from customers k),
    'staff', (select jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name, 'clinic', c.name) order by s.id) from staff s join clinics c on c.id = s.clinic_id),
    'shifts', (select coalesce(jsonb_agg(jsonb_build_object('staff_id', staff_id, 'start', to_char(starts, 'YYYY-MM-DD HH24:MI'), 'end', to_char(ends, 'YYYY-MM-DD HH24:MI'))), '[]') from shifts where starts >= p_from and starts < p_to + 1),
    'bookings', (select coalesce(jsonb_agg(card(b.id) || jsonb_build_object('staff_id', b.staff_id, 'end', to_char(b.ends, 'YYYY-MM-DD HH24:MI'), 'room', r.name, 'customer', k.name) order by b.starts), '[]')
      from bookings b join rooms r on r.id = b.room_id join pets p on p.id = b.pet_id join customers k on k.id = p.customer_id where b.status <> 'released' and b.starts >= p_from and b.starts < p_to + 1),
    'approvals', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'kind', a.kind, 'urgent', a.urgent, 'customer', k.name, 'amount', dollars(a.cents), 'reason', a.reason, 'booking', card(a.booking_id)) order by a.urgent desc, a.id), '[]')
      from approvals a join customers k on k.id = a.customer_id where a.status = 'waiting'),
    'waiting', (select count(*) from waitlist where status = 'waiting'),
    'audit', (select coalesce(jsonb_agg(x order by x.id desc), '[]') from (select id, agent, booking_id, change, to_char(at, 'Dy HH24:MI') as at from audit where agent <> 'setup' order by id desc limit 30) x)) $$;
create function thread(p_customer int) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'from', direction, 'agent', agent, 'text', body, 'at', to_char(at, 'Dy HH24:MI')) order by id), '[]') from messages where customer_id = p_customer $$;

-- ---------------------------------------------------------------- who may do what
do $$ declare r text; begin
  foreach r in array array['frontdesk','booking','changes','waitlist','noshow','refunds','staff'] loop
    if not exists (select 1 from pg_roles where rolname = 'agent_' || r) then execute 'create role agent_' || r || ' nologin'; end if;
  end loop;
end $$;
revoke execute on all functions in schema public from public;
grant execute on function receive, next_message, finish_message, try_later, customer_file, hand_over to agent_frontdesk;
grant execute on function customer_file, find_times, book, hand_over to agent_booking;
grant execute on function customer_file, find_times, move_booking, cancel_booking, hand_over to agent_changes;
grant execute on function customer_file, join_waitlist, leave_waitlist, answer_offer, hand_over, waitlist_work to agent_waitlist;
grant execute on function noshow_work to agent_noshow;
grant execute on function customer_file, refund_status, ask_exception, hand_over, refund_work to agent_refunds;
grant execute on function decide, check_in, clinic_cancel, board, thread, receive to agent_staff;
