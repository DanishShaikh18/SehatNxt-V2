-- =============================================================================
-- Supabase: profiles + appointments (auth.users–centric)
-- =============================================================================
-- SehatNxt FastAPI uses its OWN tables: public.users, public.clinics (integer id),
-- doctor_profiles, queue_tokens, slots, etc. — managed by Alembic.
--
-- Do NOT run DROP statements against those tables; you will destroy the app DB.
--
-- This file uses UUID primary keys on clinics — that CONFLICTS with the API's
-- integer clinics.id. Use this script only on a greenfield Supabase project OR
-- rename tables (e.g. sb_clinics) if you must coexist — not done here.
-- =============================================================================

-- ==========================================
-- 0) EXTENSIONS (if needed)
-- ==========================================
create extension if not exists pgcrypto;

-- ==========================================
-- 1) TABLES
-- ==========================================
create table if not exists public.clinics (
  id uuid default gen_random_uuid() primary key,
  name text not null,
  address text,
  city text,
  pincode text,
  created_at timestamptz default now()
);

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  full_name text,
  role text check (role in ('admin','doctor','receptionist','patient')),
  clinic_id uuid references public.clinics(id),
  specialty text,
  shift_start time default '09:00:00',
  shift_end time default '18:00:00',
  slot_duration int default 15,
  is_active boolean default true,
  updated_at timestamptz default now()
);

create table if not exists public.appointments (
  id uuid default gen_random_uuid() primary key,
  doctor_id uuid references public.profiles(id),
  patient_id uuid references auth.users(id),
  clinic_id uuid references public.clinics(id),
  patient_name text,
  patient_phone text,
  slot_time timestamptz not null,
  status text check (status in ('scheduled','in_consultation','completed','cancelled')) default 'scheduled',
  created_at timestamptz default now()
);

-- ==========================================
-- 2) INDEXES / LOCKS
-- ==========================================
create unique index if not exists uq_appointments_doctor_slot_active
on public.appointments (doctor_id, slot_time)
where status <> 'cancelled';

create index if not exists idx_appointments_doctor_time
on public.appointments (doctor_id, slot_time);

-- ==========================================
-- 3) AUTO PROFILE TRIGGER
-- ==========================================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, full_name, role, clinic_id)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    coalesce(new.raw_user_meta_data->>'role', 'patient'),
    nullif(new.raw_user_meta_data->>'clinic_id','')::uuid
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- ==========================================
-- 4) REALTIME
-- ==========================================
alter table public.appointments replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'appointments'
  ) then
    alter publication supabase_realtime add table public.appointments;
  end if;
end $$;

-- ==========================================
-- 5) RLS
-- ==========================================
alter table public.clinics enable row level security;
alter table public.profiles enable row level security;
alter table public.appointments enable row level security;

drop policy if exists "Public read clinics" on public.clinics;
create policy "Public read clinics"
on public.clinics
for select
using (true);

drop policy if exists "Public read active doctors" on public.profiles;
create policy "Public read active doctors"
on public.profiles
for select
using (role in ('doctor','admin','receptionist') and coalesce(is_active,true) = true);

drop policy if exists "Patients insert own appointment" on public.appointments;
create policy "Patients insert own appointment"
on public.appointments
for insert
with check (auth.uid() = patient_id);

drop policy if exists "Staff insert clinic appointment" on public.appointments;
create policy "Staff insert clinic appointment"
on public.appointments
for insert
with check (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin','doctor','receptionist')
      and p.clinic_id = appointments.clinic_id
  )
);

drop policy if exists "Patient read own appointments" on public.appointments;
create policy "Patient read own appointments"
on public.appointments
for select
using (auth.uid() = patient_id);

drop policy if exists "Staff read clinic appointments" on public.appointments;
create policy "Staff read clinic appointments"
on public.appointments
for select
using (
  exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin','doctor','receptionist')
      and p.clinic_id = appointments.clinic_id
  )
);

-- ==========================================
-- 6) SEED
-- ==========================================
insert into public.clinics (id, name, city, pincode)
values ('667deafb-d56d-4d40-bfc8-046f780f782d', 'Sehat Nxt Main Clinic', 'Delhi', '110001')
on conflict (id) do update
set name = excluded.name,
    city = excluded.city,
    pincode = excluded.pincode;

-- =============================================================================
-- REMOVED (by request / safety): duplicate second copy of sections 0–6, and:
--   DROP TABLE IF EXISTS clinics, doctor_profiles, receptionist_profiles, ...
-- That would delete FastAPI/Alembic data. Never run those drops on the app DB.
-- =============================================================================
