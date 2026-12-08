-- =====================================================================
-- Munchi - Module 1, Phase 6: administrator review of student verification.
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run 001 and 002 first.
-- Safe to run more than once.
-- =====================================================================

-- Approving or rejecting changes TWO tables: the request row and the
-- student's row in public.users. One function = one transaction, so they
-- can never disagree (e.g. request "approved" but user still "pending").
--
-- Only the FastAPI backend (service role) may call this, and the backend
-- only calls it for logged-in administrators.
create or replace function public.review_student_verification(
  p_request_id uuid,
  p_admin_id uuid,
  p_decision text,          -- 'approved' or 'rejected'
  p_reason text default null -- required when rejecting
)
returns public.student_verifications
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request public.student_verifications;
begin
  if p_decision not in ('approved', 'rejected') then
    raise exception 'Decision must be approved or rejected';
  end if;
  if p_decision = 'rejected' and coalesce(trim(p_reason), '') = '' then
    raise exception 'A reason is required when rejecting a request';
  end if;

  -- Lock the request so two admins can't review it at the same moment.
  select * into v_request
  from public.student_verifications
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Verification request not found';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'This request has already been reviewed';
  end if;

  update public.student_verifications
  set status = p_decision,
      rejection_reason = case when p_decision = 'rejected' then trim(p_reason) else null end,
      reviewed_by = p_admin_id,
      reviewed_at = now()
  where id = p_request_id
  returning * into v_request;

  update public.users
  set verification_status = p_decision,
      -- keep the team's original yes/no column in sync for other modules
      is_student_verified = (p_decision = 'approved')
  where id = v_request.user_id;

  return v_request;
end;
$$;

revoke execute on function public.review_student_verification(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.review_student_verification(uuid, uuid, text, text) to service_role;
