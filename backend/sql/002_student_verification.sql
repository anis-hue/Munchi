-- =====================================================================
-- Munchi - Module 1, Phase 5: submitting a student verification request.
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run 001_user_account_module.sql first.
-- Safe to run more than once.
-- =====================================================================

-- Submitting a request changes TWO things: it adds a row to
-- student_verifications AND sets users.verification_status = 'pending'.
-- Doing both inside one function makes it a single transaction: either both
-- changes are saved, or neither is.
--
-- Only the FastAPI backend (service role) may call this. The backend has
-- already checked the USM email and email confirmation; this function
-- re-checks the status while holding a row lock, so double-tapping the
-- button cannot create two requests.
create or replace function public.submit_student_verification(
  p_user_id uuid,
  p_usm_email text
)
returns public.student_verifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.users;
  v_request public.student_verifications;
begin
  -- "for update" locks this user's row until the function finishes.
  select * into v_profile from public.users where id = p_user_id for update;

  if not found then
    raise exception 'User not found';
  end if;
  if v_profile.role <> 'student' then
    raise exception 'Only student accounts can request verification';
  end if;
  if v_profile.verification_status = 'pending' then
    raise exception 'Your verification request is already waiting for review';
  end if;
  if v_profile.verification_status = 'approved' then
    raise exception 'You are already a verified student';
  end if;

  insert into public.student_verifications (user_id, usm_email)
  values (p_user_id, lower(p_usm_email))
  returning * into v_request;

  update public.users
  set verification_status = 'pending'
  where id = p_user_id;

  return v_request;
end;
$$;

-- Nobody but the backend may run it.
revoke execute on function public.submit_student_verification(uuid, text) from public, anon, authenticated;
grant execute on function public.submit_student_verification(uuid, text) to service_role;
