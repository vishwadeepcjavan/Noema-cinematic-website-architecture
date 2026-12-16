-- NOEMA Phase 8: Reservation platform schema
-- Apply in Supabase SQL editor or via Supabase CLI migrations.
-- This migration is idempotent where practical.

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin users (authorization mapping; identity lives in Supabase Auth)
-- ---------------------------------------------------------------------------
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text,
  role text not null default 'admin' check (role in ('admin', 'manager')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists admin_users_auth_user_id_idx on public.admin_users(auth_user_id);
create index if not exists admin_users_active_idx on public.admin_users(is_active);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at
before update on public.admin_users
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Restaurant settings (single-row configuration)
-- ---------------------------------------------------------------------------
create table if not exists public.restaurant_settings (
  id uuid primary key default gen_random_uuid(),
  singleton_key boolean not null default true unique check (singleton_key = true),
  restaurant_name text not null default 'Noema Greek Gastrobar',
  timezone text not null default 'America/Chicago',
  max_party_size integer not null default 10 check (max_party_size between 1 and 20),
  max_covers_per_slot integer not null default 24 check (max_covers_per_slot between 1 and 200),
  slot_interval_minutes integer not null default 30 check (slot_interval_minutes in (15, 30, 60)),
  booking_window_days integer not null default 60 check (booking_window_days between 1 and 365),
  same_day_cutoff_minutes integer not null default 60 check (same_day_cutoff_minutes between 0 and 1440),
  is_accepting_reservations boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_restaurant_settings_updated_at on public.restaurant_settings;
create trigger trg_restaurant_settings_updated_at
before update on public.restaurant_settings
for each row execute function public.set_updated_at();

insert into public.restaurant_settings (singleton_key)
values (true)
on conflict (singleton_key) do nothing;

-- ---------------------------------------------------------------------------
-- Time slots (configurable service slots)
-- ---------------------------------------------------------------------------
create table if not exists public.time_slots (
  id uuid primary key default gen_random_uuid(),
  label text not null,
  service_time time not null unique,
  max_covers integer not null check (max_covers between 1 and 200),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists time_slots_active_sort_idx on public.time_slots(is_active, sort_order, service_time);

drop trigger if exists trg_time_slots_updated_at on public.time_slots;
create trigger trg_time_slots_updated_at
before update on public.time_slots
for each row execute function public.set_updated_at();

insert into public.time_slots (label, service_time, max_covers, sort_order)
values
  ('4:00 PM', '16:00', 24, 10),
  ('4:30 PM', '16:30', 24, 20),
  ('5:00 PM', '17:00', 24, 30),
  ('5:30 PM', '17:30', 24, 40),
  ('6:00 PM', '18:00', 24, 50),
  ('6:30 PM', '18:30', 24, 60),
  ('7:00 PM', '19:00', 24, 70),
  ('7:30 PM', '19:30', 24, 80),
  ('8:00 PM', '20:00', 24, 90),
  ('8:30 PM', '20:30', 20, 100),
  ('9:00 PM', '21:00', 16, 110)
on conflict (service_time) do nothing;

-- ---------------------------------------------------------------------------
-- Reservations
-- ---------------------------------------------------------------------------
create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  full_name text not null,
  email text not null,
  phone text not null,
  reservation_date date not null,
  reservation_time time not null,
  party_size integer not null check (party_size between 1 and 20),
  special_requests text,
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'rejected', 'cancelled')),
  source text not null default 'website',
  notes_internal text,
  confirmed_at timestamptz,
  rejected_at timestamptz,
  cancelled_at timestamptz,
  email_last_status text,
  email_last_error text,
  email_last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reservations_email_format check (position('@' in email) > 1),
  constraint reservations_name_length check (char_length(trim(full_name)) between 2 and 120),
  constraint reservations_phone_length check (char_length(trim(phone)) between 7 and 40),
  constraint reservations_special_requests_length check (special_requests is null or char_length(special_requests) <= 500)
);

create index if not exists reservations_date_time_idx on public.reservations(reservation_date, reservation_time);
create index if not exists reservations_status_idx on public.reservations(status);
create index if not exists reservations_created_at_idx on public.reservations(created_at desc);
create index if not exists reservations_email_idx on public.reservations(lower(email));
create index if not exists reservations_reference_idx on public.reservations(reference);
create index if not exists reservations_active_slot_idx
  on public.reservations(reservation_date, reservation_time)
  where status in ('pending', 'confirmed');

drop trigger if exists trg_reservations_updated_at on public.reservations;
create trigger trg_reservations_updated_at
before update on public.reservations
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Authorization helpers
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.auth_user_id = auth.uid()
      and au.is_active = true
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Atomic public booking RPC (server-authoritative availability/capacity)
-- ---------------------------------------------------------------------------
create or replace function public.create_reservation(
  p_full_name text,
  p_email text,
  p_phone text,
  p_reservation_date date,
  p_reservation_time time,
  p_party_size integer,
  p_special_requests text default null
)
returns table (
  reference text,
  reservation_date date,
  reservation_time time,
  party_size integer,
  status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.restaurant_settings%rowtype;
  v_slot public.time_slots%rowtype;
  v_now_local timestamp;
  v_slot_local timestamp;
  v_used_covers integer;
  v_reference text;
  v_name text;
  v_email text;
  v_phone text;
  v_special text;
begin
  if p_reservation_date is null or p_reservation_time is null then
    raise exception 'Reservation date and time are required.' using errcode = '22023';
  end if;

  v_name := trim(coalesce(p_full_name, ''));
  v_email := lower(trim(coalesce(p_email, '')));
  v_phone := trim(coalesce(p_phone, ''));
  v_special := nullif(trim(coalesce(p_special_requests, '')), '');

  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Please enter a valid full name.' using errcode = '22023';
  end if;
  if position('@' in v_email) < 2 or char_length(v_email) > 254 then
    raise exception 'Please enter a valid email address.' using errcode = '22023';
  end if;
  if char_length(v_phone) < 7 or char_length(v_phone) > 40 then
    raise exception 'Please enter a valid phone number.' using errcode = '22023';
  end if;
  if p_party_size is null or p_party_size < 1 then
    raise exception 'Party size must be at least 1.' using errcode = '22023';
  end if;
  if v_special is not null and char_length(v_special) > 500 then
    raise exception 'Special requests are too long.' using errcode = '22023';
  end if;

  select * into v_settings
  from public.restaurant_settings
  where singleton_key = true
  for update;

  if not found then
    raise exception 'Reservation settings are unavailable.' using errcode = 'P0001';
  end if;
  if not v_settings.is_accepting_reservations then
    raise exception 'Reservations are not currently being accepted.' using errcode = 'P0001';
  end if;
  if p_party_size > v_settings.max_party_size then
    raise exception 'Party size exceeds the maximum allowed for online reservations.' using errcode = '22023';
  end if;
  if p_reservation_date > (current_date + v_settings.booking_window_days) then
    raise exception 'That date is outside the booking window.' using errcode = '22023';
  end if;

  v_now_local := now() at time zone v_settings.timezone;
  v_slot_local := (p_reservation_date + p_reservation_time);

  if v_slot_local < (v_now_local + make_interval(mins => v_settings.same_day_cutoff_minutes)) then
    raise exception 'That time is no longer available.' using errcode = '22023';
  end if;

  select * into v_slot
  from public.time_slots
  where service_time = p_reservation_time
    and is_active = true
  for update;

  if not found then
    raise exception 'The selected time is not available.' using errcode = '22023';
  end if;

  -- Lock active reservations for the slot to make capacity checks atomic.
  perform 1
  from public.reservations r
  where r.reservation_date = p_reservation_date
    and r.reservation_time = p_reservation_time
    and r.status in ('pending', 'confirmed')
  for update;

  select coalesce(sum(r.party_size), 0) into v_used_covers
  from public.reservations r
  where r.reservation_date = p_reservation_date
    and r.reservation_time = p_reservation_time
    and r.status in ('pending', 'confirmed');

  if (v_used_covers + p_party_size) > least(v_slot.max_covers, v_settings.max_covers_per_slot) then
    raise exception 'That time is fully booked. Please choose another time.' using errcode = 'P0001';
  end if;

  v_reference :=
    'NMA-' ||
    to_char(p_reservation_date, 'YYYYMMDD') || '-' ||
    upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.reservations (
    reference,
    full_name,
    email,
    phone,
    reservation_date,
    reservation_time,
    party_size,
    special_requests,
    status,
    source
  ) values (
    v_reference,
    v_name,
    v_email,
    v_phone,
    p_reservation_date,
    p_reservation_time,
    p_party_size,
    v_special,
    'pending',
    'website'
  );

  return query
  select v_reference, p_reservation_date, p_reservation_time, p_party_size, 'pending'::text;
end;
$$;

revoke all on function public.create_reservation(text, text, text, date, time, integer, text) from public;
grant execute on function public.create_reservation(text, text, text, date, time, integer, text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public availability RPC (returns aggregate availability only; no PII)
-- ---------------------------------------------------------------------------
create or replace function public.get_available_time_slots(
  p_reservation_date date,
  p_party_size integer
)
returns table (
  slot_time time,
  label text,
  remaining_covers integer,
  is_available boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.restaurant_settings%rowtype;
  v_now_local timestamp;
  v_slot_local timestamp;
begin
  select * into v_settings
  from public.restaurant_settings
  where singleton_key = true;

  if not found or not v_settings.is_accepting_reservations then
    return;
  end if;
  if p_reservation_date is null or p_party_size is null then
    return;
  end if;
  if p_party_size < 1 or p_party_size > v_settings.max_party_size then
    return;
  end if;
  if p_reservation_date < (now() at time zone v_settings.timezone)::date then
    return;
  end if;
  if p_reservation_date > ((now() at time zone v_settings.timezone)::date + v_settings.booking_window_days) then
    return;
  end if;

  v_now_local := now() at time zone v_settings.timezone;

  return query
  select
    ts.service_time as slot_time,
    ts.label,
    greatest(least(ts.max_covers, v_settings.max_covers_per_slot) - coalesce(booked.used_covers, 0), 0)::integer as remaining_covers,
    (
      greatest(least(ts.max_covers, v_settings.max_covers_per_slot) - coalesce(booked.used_covers, 0), 0) >= p_party_size
      and (
        (p_reservation_date + ts.service_time) >= (v_now_local + make_interval(mins => v_settings.same_day_cutoff_minutes))
      )
    ) as is_available
  from public.time_slots ts
  left join (
    select r.reservation_time, sum(r.party_size)::integer as used_covers
    from public.reservations r
    where r.reservation_date = p_reservation_date
      and r.status in ('pending', 'confirmed')
    group by r.reservation_time
  ) booked on booked.reservation_time = ts.service_time
  where ts.is_active = true
  order by ts.sort_order, ts.service_time;
end;
$$;

revoke all on function public.get_available_time_slots(date, integer) from public;
grant execute on function public.get_available_time_slots(date, integer) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Admin status transition RPC (server-side permission check)
-- ---------------------------------------------------------------------------
create or replace function public.admin_update_reservation_status(
  p_reservation_id uuid,
  p_new_status text
)
returns public.reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.reservations%rowtype;
  v_status text;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.' using errcode = '42501';
  end if;

  v_status := lower(trim(coalesce(p_new_status, '')));
  if v_status not in ('confirmed', 'rejected', 'cancelled') then
    raise exception 'Invalid status transition.' using errcode = '22023';
  end if;

  update public.reservations
  set
    status = v_status,
    confirmed_at = case when v_status = 'confirmed' then now() else confirmed_at end,
    rejected_at = case when v_status = 'rejected' then now() else rejected_at end,
    cancelled_at = case when v_status = 'cancelled' then now() else cancelled_at end
  where id = p_reservation_id
  returning * into v_row;

  if not found then
    raise exception 'Reservation not found.' using errcode = 'P0002';
  end if;

  return v_row;
end;
$$;

revoke all on function public.admin_update_reservation_status(uuid, text) from public;
grant execute on function public.admin_update_reservation_status(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.admin_users enable row level security;
alter table public.restaurant_settings enable row level security;
alter table public.time_slots enable row level security;
alter table public.reservations enable row level security;

-- admin_users: admins can read their own record; service role (bypasses RLS) manages.
drop policy if exists "admin_users_select_own" on public.admin_users;
create policy "admin_users_select_own"
on public.admin_users
for select
to authenticated
using (auth_user_id = auth.uid() and is_active = true);

-- restaurant_settings: public read (non-sensitive configuration)
drop policy if exists "restaurant_settings_public_read" on public.restaurant_settings;
create policy "restaurant_settings_public_read"
on public.restaurant_settings
for select
to anon, authenticated
using (true);

drop policy if exists "restaurant_settings_admin_write" on public.restaurant_settings;
create policy "restaurant_settings_admin_write"
on public.restaurant_settings
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- time_slots: public read (availability UI), admin manage
drop policy if exists "time_slots_public_read" on public.time_slots;
create policy "time_slots_public_read"
on public.time_slots
for select
to anon, authenticated
using (true);

drop policy if exists "time_slots_admin_write" on public.time_slots;
create policy "time_slots_admin_write"
on public.time_slots
for all
to authenticated
using (public.is_admin())
with check (public.is_admin());

-- reservations: NO public select. NO public direct insert/update/delete.
-- Public bookings go through create_reservation() RPC (SECURITY DEFINER).
-- Admins can manage reservations.
drop policy if exists "reservations_admin_select" on public.reservations;
create policy "reservations_admin_select"
on public.reservations
for select
to authenticated
using (public.is_admin());

drop policy if exists "reservations_admin_insert" on public.reservations;
create policy "reservations_admin_insert"
on public.reservations
for insert
to authenticated
with check (public.is_admin());

drop policy if exists "reservations_admin_update" on public.reservations;
create policy "reservations_admin_update"
on public.reservations
for update
to authenticated
using (public.is_admin())
with check (public.is_admin());

drop policy if exists "reservations_admin_delete" on public.reservations;
create policy "reservations_admin_delete"
on public.reservations
for delete
to authenticated
using (public.is_admin());

commit;
