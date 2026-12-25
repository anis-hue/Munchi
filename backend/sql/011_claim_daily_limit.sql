-- =====================================================================
-- Munchi - Claim limit per day (all deals), Malaysia time
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 010. Safe to re-run.
--
-- RULES (replaces the 007/009 rule "up to 3 claims per student per deal,
-- ever"):
--   * A student may make up to 3 claims per calendar day, across ALL deals.
--   * A claim counts while it is live (reserved) or redeemed. Cancelled
--     and expired claims do not count.
--   * "Today" starts at midnight in Asia/Kuala_Lumpur (UTC+8). A claim
--     counts for the day it was made, even if redeemed on another day.
--
-- Only create_claim changes. The signature is the same, so the backend
-- call does not change. Everything else from migration 009 is kept as is
-- (the half price for non-students, the 10-minute hold, the sweep).
-- =====================================================================


create or replace function public.create_claim(
  p_student_id  uuid,
  p_deal_id     uuid,
  p_qr_token    text,
  p_is_verified boolean
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_deal    public.deals%rowtype;
  v_count   int;
  v_code    text;
  v_tries   int := 0;
  v_claim   public.redemptions%rowtype;
  v_price   numeric;
  -- Midnight today in Kuala Lumpur, as a timestamptz.
  v_day_start timestamptz :=
    (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur')) at time zone 'Asia/Kuala_Lumpur';
begin
  -- Serialise claims per student, so quick double taps cannot both pass the limit.
  perform pg_advisory_xact_lock(hashtext(p_student_id::text));

  -- Free up claims whose 10 minutes are over (and their codes).
  update public.redemptions set status = 'expired'
   where status = 'reserved' and expires_at <= now();

  select * into v_deal from public.deals where id = p_deal_id;
  if not found then
    return jsonb_build_object('error', 'deal_not_found');
  end if;

  if v_deal.status <> 'active'
     or (v_deal.expiry_date is not null and v_deal.expiry_date < current_date) then
    return jsonb_build_object('error', 'deal_unavailable');
  end if;

  if v_deal.stock_quantity < 1 then
    return jsonb_build_object('error', 'sold_out');
  end if;

  -- Price for this student. Non-students get half of the student discount.
  if v_deal.student_only and not p_is_verified then
    v_price := round(v_deal.original_price * (100 - v_deal.discount_pct / 2) / 100, 2);
  else
    v_price := v_deal.current_price;
  end if;

  -- Daily limit: this student's live or redeemed claims made today, any deal.
  select count(*) into v_count from public.redemptions
   where student_id = p_student_id
     and (status = 'redeemed' or status = 'reserved')
     and created_at >= v_day_start;
  if v_count >= 3 then
    return jsonb_build_object('error', 'limit_reached');
  end if;

  -- Pick a 4-digit code that no live claim is using.
  loop
    v_code := lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (
      select 1 from public.redemptions
       where backup_code = v_code and status = 'reserved'
    );
    v_tries := v_tries + 1;
    if v_tries > 50 then
      return jsonb_build_object('error', 'try_again');
    end if;
  end loop;

  insert into public.redemptions
    (deal_id, student_id, qr_token, locked_price, status, backup_code, expires_at)
  values
    (p_deal_id, p_student_id, p_qr_token, v_price, 'reserved',
     v_code, now() + interval '10 minutes')
  returning * into v_claim;

  return jsonb_build_object('ok', true, 'claim', to_jsonb(v_claim), 'deal_title', v_deal.title);
end;
$$;
