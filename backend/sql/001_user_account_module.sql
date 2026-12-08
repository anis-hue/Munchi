-- =====================================================================
-- Munchi - Module 1: User Account & Admin Management
-- Database setup, built on the team's existing public.users table.
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Then run 002 and 003 the same way.
-- Safe to run more than once. If any line fails, Supabase undoes the
-- whole file, so nothing is left half-done.
--
-- WHAT THIS CHANGES IN SHARED TABLES (agreed with the team):
--   public.users: ONLY ADDS 4 columns (phone, account_status,
--   verification_status, updated_at). No existing column is renamed,
--   changed or removed. is_student_verified is kept and kept in sync.
-- It does NOT touch vendors, deals or redemptions.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. ADD MODULE 1 COLUMNS TO THE TEAM'S users TABLE
-- Existing columns used as they are: id, full_name, email, role
-- ('student' | 'vendor' | 'admin'), is_student_verified, created_at.
-- ---------------------------------------------------------------------
alter table public.users
  add column if not exists phone text,
  add column if not exists account_status text not null default 'active',
  add column if not exists verification_status text not null default 'unverified',
  add column if not exists updated_at timestamptz not null default now();

-- Allowed values for the new columns (added only if not there yet).
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_phone_format_check') then
    alter table public.users add constraint users_phone_format_check
      check (phone is null or phone ~ '^\+?[0-9 -]{7,20}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_account_status_check') then
    alter table public.users add constraint users_account_status_check
      check (account_status in ('active', 'suspended'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'users_verification_status_check') then
    alter table public.users add constraint users_verification_status_check
      check (verification_status in ('unverified', 'pending', 'approved', 'rejected'));
  end if;
end;
$$;

-- Users already marked verified by other modules count as approved.
update public.users
set verification_status = 'approved'
where is_student_verified = true and verification_status = 'unverified';


-- ---------------------------------------------------------------------
-- 2. STUDENT VERIFICATIONS
-- Every verification request a student submits, with its review result.
-- ---------------------------------------------------------------------
create table if not exists public.student_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users (id) on delete cascade,
  usm_email text not null,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  rejection_reason text,
  submitted_at timestamptz not null default now(),
  -- If the reviewing admin's account is ever removed, keep the history.
  reviewed_by uuid references public.users (id) on delete set null,
  reviewed_at timestamptz
);

-- A student can only have ONE pending request at a time.
create unique index if not exists student_verifications_one_pending_per_user
  on public.student_verifications (user_id)
  where status = 'pending';

create index if not exists student_verifications_status_idx
  on public.student_verifications (status);


-- ---------------------------------------------------------------------
-- 3. TRIGGER: add a row to public.users when someone signs up.
-- The app sends full_name and role as sign-up "metadata".
-- SECURITY: only 'student' or 'vendor' can be chosen at sign-up.
-- Anything else (including 'admin') becomes 'student'.
-- users.id is set to the Supabase Auth id, so both always match.
-- ---------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
begin
  if requested_role is null or requested_role not in ('student', 'vendor') then
    requested_role := 'student';
  end if;

  insert into public.users (id, email, full_name, role)
  values (
    new.id,
    new.email,
    coalesce(left(trim(new.raw_user_meta_data ->> 'full_name'), 100), ''),
    requested_role
  )
  on conflict do nothing; -- a row may already exist (e.g. created by another module)
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();


-- ---------------------------------------------------------------------
-- 4. TRIGGER: keep users.updated_at current on every change.
-- ---------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists users_set_updated_at on public.users;
create trigger users_set_updated_at
  before update on public.users
  for each row execute function public.set_updated_at();


-- ---------------------------------------------------------------------
-- 5. HELPER FOR OTHER MODULES
-- Modules 2 and 3 can call this to decide whether a user may see
-- student-only deals, e.g.  select public.is_verified_student(auth.uid());
-- (users.is_student_verified is also kept in sync for simple checks.)
-- ---------------------------------------------------------------------
create or replace function public.is_verified_student(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.users
    where id = uid
      and role = 'student'
      and verification_status = 'approved'
      and account_status = 'active'
  );
$$;

revoke execute on function public.is_verified_student(uuid) from public, anon;
grant execute on function public.is_verified_student(uuid) to authenticated, service_role;


-- ---------------------------------------------------------------------
-- 6. PERMISSIONS + ROW LEVEL SECURITY (RLS)
--
-- Before this script, no app role could read or write public.users at
-- all, so these lines only ADD access:
--   * a logged-in user may read ONLY their own row
--   * and edit ONLY full_name and phone on it
--   * never role, account_status, verification_status, is_student_verified
-- The FastAPI backend uses the service role for admin work.
-- ---------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.student_verifications enable row level security;

revoke insert, update, delete on public.users from anon, authenticated;
grant select on public.users to authenticated;
grant update (full_name, phone) on public.users to authenticated;
grant all on public.users to service_role;

revoke all on public.student_verifications from anon, authenticated;
grant select on public.student_verifications to authenticated;
grant all on public.student_verifications to service_role;

drop policy if exists "Module 1: users can view own row" on public.users;
create policy "Module 1: users can view own row"
  on public.users for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Module 1: users can update own row" on public.users;
create policy "Module 1: users can update own row"
  on public.users for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

drop policy if exists "Module 1: users can view own verification requests" on public.student_verifications;
create policy "Module 1: users can view own verification requests"
  on public.student_verifications for select
  to authenticated
  using ((select auth.uid()) = user_id);


-- ---------------------------------------------------------------------
-- 7. BACKFILL: give a users row to anyone who signed up before this
-- script was run (the trigger only handles NEW sign-ups).
-- ---------------------------------------------------------------------
insert into public.users (id, email, full_name, role)
select
  u.id,
  u.email,
  coalesce(left(trim(u.raw_user_meta_data ->> 'full_name'), 100), ''),
  case when u.raw_user_meta_data ->> 'role' = 'vendor' then 'vendor' else 'student' end
from auth.users u
where not exists (select 1 from public.users p where p.id = u.id)
on conflict do nothing;


-- =====================================================================
-- AFTER RUNNING 001-003 - make yourself the first administrator.
-- (Admins can never be created from the app, on purpose.)
-- 1. Register an account in the app (or Dashboard -> Authentication).
-- 2. Run this in a NEW query, with your own email:
--
--    update public.users set role = 'admin' where email = 'your-email@example.com';
-- =====================================================================
