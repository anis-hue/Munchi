-- =============================================================================
-- 015_security_fixes.sql  (Module 1, Phase 7: testing and bug fixes)
--
-- Fixes from the Supabase security advisor and our own checks. Safe to run
-- more than once. Changes no data.
--
-- 1. vendors: the logged-out (anon) key could read EVERY column of active
--    shops, including owner_id (the owner's account id). Migration 004 meant
--    to allow only some columns; a table-wide grant was added later. The
--    anon key now gets exactly the columns the logged-in key already has.
--    The app reads shops through the backend, so nothing in the app changes.
--
-- 2. handle_new_user() (sign-up trigger, 001) could be called through the
--    API. Postgres refuses to run a trigger function that way, so it was not
--    exploitable, but only the trigger needs it.
--
-- Reviewed and kept on purpose (advisor warnings that are expected):
--   * is_verified_student(uid): logged-in users must be able to run it,
--     because the deals Row Level Security policy (004) calls it as them.
--   * redemptions and admin_activity_log: RLS on with no policies, so the
--     app's own keys read nothing; only the backend (service role) uses them.
--   * Leaked password protection is an Auth setting, not SQL: Supabase
--     dashboard > Authentication > Passwords (needs a paid plan).
-- =============================================================================

-- 1. vendors: column-level read access for the logged-out key
revoke select on public.vendors from anon;
grant select (id, name, category, latitude, longitude, is_active, created_at)
  on public.vendors to anon;

-- 2. sign-up trigger function: no direct calls
revoke execute on function public.handle_new_user() from public, anon, authenticated;
