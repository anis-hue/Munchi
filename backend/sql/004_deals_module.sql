-- =====================================================================
-- Munchi - Module 2: Product & Deal Management (access rules)
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 001-003. Safe to re-run.
--
-- WHY: the earlier policy "Allow anon/authenticated write deals" let anyone
-- with the publishable key (it is in the mobile app) create, change and
-- delete deals. From now on the app never writes these tables directly.
-- All writes go through the FastAPI backend (service role), which checks
-- the login, the role and vendor ownership.
--
-- Tables touched: public.deals, public.vendors, public.redemptions.
-- Table not touched: public.users.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. REMOVE THE OPEN POLICIES ADDED EARLIER
-- ---------------------------------------------------------------------
drop policy if exists "Allow anon/authenticated write deals" on public.deals;
drop policy if exists "Allow public read access to deals" on public.deals;


-- ---------------------------------------------------------------------
-- 2. START FROM ZERO: no direct table access for the app roles.
-- Supabase gives new tables full grants by default, so revoke them here.
-- ---------------------------------------------------------------------
revoke all on public.deals, public.vendors, public.redemptions from anon, authenticated;

alter table public.deals enable row level security;
alter table public.vendors enable row level security;
alter table public.redemptions enable row level security;


-- ---------------------------------------------------------------------
-- 3. VENDORS: anyone may read active vendors, but not owner_id
-- (owner_id is a user id, so it stays private).
-- ---------------------------------------------------------------------
grant select (id, name, category, latitude, longitude, is_active, created_at)
  on public.vendors to anon, authenticated;

drop policy if exists "Module 2: read active vendors" on public.vendors;
create policy "Module 2: read active vendors"
  on public.vendors for select
  to anon, authenticated
  using (is_active = true);


-- ---------------------------------------------------------------------
-- 4. DEALS: read-only for the app. Student-only deals are visible only to
-- verified students (the same rule as public.is_verified_student()).
-- Anonymous visitors see only non-student deals.
-- ---------------------------------------------------------------------
grant select on public.deals to anon, authenticated;

drop policy if exists "Module 2: anon read non-student deals" on public.deals;
create policy "Module 2: anon read non-student deals"
  on public.deals for select
  to anon
  using (student_only = false);

drop policy if exists "Module 2: logged-in read deals" on public.deals;
create policy "Module 2: logged-in read deals"
  on public.deals for select
  to authenticated
  using (
    student_only = false
    or public.is_verified_student((select auth.uid()))
  );


-- ---------------------------------------------------------------------
-- 5. REDEMPTIONS: no access for the app. Only the backend touches them
-- (QR claims and vendor verification, added in a later step).
-- ---------------------------------------------------------------------
-- (no grants and no policies for anon / authenticated)


-- ---------------------------------------------------------------------
-- 6. BACKEND (service_role) keeps full access.
-- ---------------------------------------------------------------------
grant all on public.vendors to service_role;
grant all on public.deals to service_role;
grant all on public.redemptions to service_role;


-- ---------------------------------------------------------------------
-- 7. DATABASE BACKSTOP for prices: a current price can never be above
-- the original price. The backend also checks the discount maths.
-- ---------------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'deals_current_not_above_original') then
    alter table public.deals add constraint deals_current_not_above_original
      check (current_price <= original_price);
  end if;
end;
$$;


-- =====================================================================
-- CHECK IT WORKED (run these after the file; you should see the results
-- described in the comments)
-- =====================================================================
-- Only the two read policies on deals, the vendors read policy, and
-- nothing on redemptions:
-- select tablename, policyname, roles, cmd
--   from pg_policies where tablename in ('deals', 'vendors', 'redemptions');
--
-- No write rights for anon/authenticated (expect zero rows):
-- select table_name, grantee, privilege_type
--   from information_schema.role_table_grants
--  where table_schema = 'public'
--    and table_name in ('deals', 'vendors', 'redemptions')
--    and grantee in ('anon', 'authenticated')
--    and privilege_type in ('INSERT', 'UPDATE', 'DELETE');
