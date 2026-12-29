-- =============================================================================
-- 014_admin_tools.sql  (Module 1, Phase 6: admin dashboard)
--
-- 1. vendors.approval_status: pending / approved / rejected
-- 2. admin_activity_log: an append-only record of what administrators did.
--    Who reviewed a shop, when, and their note live here, not on vendors:
--    the discovery endpoint sends whole vendor rows (minus owner_id) to the
--    app, so any column added to vendors is visible to students.
--
-- Safe to run more than once. Changes nothing for the other modules:
--   * every existing shop becomes 'approved', and new shops are 'approved'
--     by default too, so a teammate's INSERT behaves exactly as before;
--   * the one new rule is that a shop that is NOT approved is never active
--     (shown to students). Approved shops keep whatever is_active they had.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Vendor approval
-- ---------------------------------------------------------------------------
alter table public.vendors
  add column if not exists approval_status text not null default 'approved';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'vendors_approval_status_check') then
    alter table public.vendors add constraint vendors_approval_status_check
      check (approval_status in ('pending', 'approved', 'rejected'));
  end if;
end $$;

-- A pending or rejected shop is hidden from students, whoever changes it.
create or replace function public.vendors_hide_unapproved()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.approval_status <> 'approved' then
    new.is_active := false;
  end if;
  return new;
end;
$$;

drop trigger if exists vendors_hide_unapproved on public.vendors;
create trigger vendors_hide_unapproved
  before insert or update of approval_status, is_active on public.vendors
  for each row execute function public.vendors_hide_unapproved();

-- approval_status is the only new vendor column. Students only ever see
-- active (so approved) shops, where it always says 'approved'.

-- ---------------------------------------------------------------------------
-- 2. Admin activity log
-- ---------------------------------------------------------------------------
create table if not exists public.admin_activity_log (
  id          uuid primary key default gen_random_uuid(),
  -- Kept when the admin's account is later deleted (becomes null).
  admin_id    uuid references public.users(id) on delete set null,
  action      text not null check (action in (
                'user.suspended', 'user.reactivated', 'user.edited',
                'verification.approved', 'verification.rejected',
                'vendor.approved', 'vendor.rejected', 'vendor.set_pending',
                'vendor.edited', 'vendor.owner_changed',
                'vendor.shown', 'vendor.hidden', 'vendor.halal_changed'
              )),
  target_type text not null check (target_type in ('user', 'vendor', 'verification')),
  target_id   uuid not null,
  -- Short, non-personal details: which fields changed (not their values),
  -- a decision note or reason written by the admin.
  details     jsonb not null default '{}'::jsonb
              check (octet_length(details::text) <= 2000),
  created_at  timestamptz not null default now()
);

create index if not exists admin_activity_log_created_idx on public.admin_activity_log (created_at desc);
create index if not exists admin_activity_log_target_idx on public.admin_activity_log (target_type, target_id, created_at desc);

-- Append-only: rows can be added, never edited or removed. The only update
-- allowed is the automatic admin_id -> null when an admin account is deleted.
create or replace function public.admin_activity_log_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'The admin activity log cannot be deleted from';
  end if;
  if new.admin_id is not null
     or new.id is distinct from old.id
     or new.action is distinct from old.action
     or new.target_type is distinct from old.target_type
     or new.target_id is distinct from old.target_id
     or new.details is distinct from old.details
     or new.created_at is distinct from old.created_at then
    raise exception 'The admin activity log cannot be changed';
  end if;
  return new;
end;
$$;

drop trigger if exists admin_activity_log_append_only on public.admin_activity_log;
create trigger admin_activity_log_append_only
  before update or delete on public.admin_activity_log
  for each row execute function public.admin_activity_log_append_only();

-- Only the backend (service role) reads and writes the log; admins see it
-- through GET /admin/activity, which checks their role. RLS is on with no
-- policies, so the app's own keys (anon / authenticated) see nothing.
alter table public.admin_activity_log enable row level security;
revoke all on public.admin_activity_log from anon, authenticated;
grant select, insert on public.admin_activity_log to service_role;
revoke update, delete, truncate on public.admin_activity_log from service_role;

-- Trigger functions are not meant to be called directly.
revoke execute on function public.vendors_hide_unapproved() from public, anon, authenticated;
revoke execute on function public.admin_activity_log_append_only() from public, anon, authenticated;
