-- =====================================================================
-- Munchi - Module 2: "Claim in store" + QR / 4-digit code redemption
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 004-006. Safe to re-run.
--
-- RULES (agreed):
--   * A claim reserves nothing. Stock is only taken off when the vendor
--     verifies the QR or 4-digit code at the counter.
--   * A claim lasts 10 minutes, or until the student cancels it.
--   * A student may hold up to 3 claims per deal (reserved or redeemed).
--   * Only verified students may claim deals with student_only = true.
--
-- All writes happen through the FastAPI backend (service role). The two
-- functions below do the multi-step work in ONE transaction, so two taps
-- or two scans at the same moment cannot break the limit or the stock.
--
-- Tables touched: public.redemptions, public.deals.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. NEW COLUMNS ON redemptions
-- ---------------------------------------------------------------------
alter table public.redemptions
  add column if not exists backup_code  text,
  add column if not exists expires_at   timestamptz,
  add column if not exists cancelled_at timestamptz;

alter table public.redemptions drop constraint if exists redemptions_backup_code_format;
alter table public.redemptions add constraint redemptions_backup_code_format
  check (backup_code is null or backup_code ~ '^[0-9]{4}$');

-- Two live claims can never share a 4-digit code.
create unique index if not exists redemptions_active_backup_code
  on public.redemptions (backup_code) where status = 'reserved';

create index if not exists redemptions_student_deal_idx
  on public.redemptions (student_id, deal_id);


-- ---------------------------------------------------------------------
-- 2. create_claim: the student taps "Claim in store"
-- Returns jsonb: {ok: true, claim: {...}, deal_title} or {error: "..."}.
-- Errors are returned, not raised, so the expiry sweep below is kept.
-- ---------------------------------------------------------------------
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

  -- Same answer as "deal does not exist", so the existence of
  -- student-only deals is not revealed to other users.
  if v_deal.student_only and not p_is_verified then
    return jsonb_build_object('error', 'deal_not_found');
  end if;

  if v_deal.stock_quantity < 1 then
    return jsonb_build_object('error', 'sold_out');
  end if;

  select count(*) into v_count from public.redemptions
   where student_id = p_student_id
     and deal_id = p_deal_id
     and (status = 'redeemed' or status = 'reserved');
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
    (p_deal_id, p_student_id, p_qr_token, v_deal.current_price, 'reserved',
     v_code, now() + interval '10 minutes')
  returning * into v_claim;

  return jsonb_build_object('ok', true, 'claim', to_jsonb(v_claim), 'deal_title', v_deal.title);
end;
$$;


-- ---------------------------------------------------------------------
-- 3. redeem_claim: the vendor scans the QR or types the 4-digit code
-- Returns jsonb: {ok: true, ...} or {error: "..."}.
-- Only one scan can win: the claim row is locked while it is checked.
-- ---------------------------------------------------------------------
create or replace function public.redeem_claim(
  p_vendor_id  uuid,
  p_qr_token   text,
  p_backup_code text
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_claim public.redemptions%rowtype;
  v_deal  public.deals%rowtype;
begin
  update public.redemptions set status = 'expired'
   where status = 'reserved' and expires_at <= now();

  if p_qr_token is not null then
    select * into v_claim from public.redemptions
     where qr_token = p_qr_token
     for update;
  else
    select * into v_claim from public.redemptions
     where backup_code = p_backup_code and status = 'reserved'
     for update;
  end if;

  if not found then
    return jsonb_build_object('error', 'not_found');
  end if;

  select * into v_deal from public.deals where id = v_claim.deal_id for update;

  -- A claim for another vendor's deal looks the same as no claim at all.
  if v_deal.vendor_id <> p_vendor_id then
    return jsonb_build_object('error', 'not_found');
  end if;

  if v_claim.status = 'redeemed' then
    return jsonb_build_object('error', 'already_redeemed');
  elsif v_claim.status = 'expired' then
    return jsonb_build_object('error', 'expired');
  elsif v_claim.status <> 'reserved' then
    return jsonb_build_object('error', 'not_valid');
  end if;

  if v_deal.stock_quantity < 1 then
    return jsonb_build_object('error', 'sold_out');
  end if;

  update public.deals
     set stock_quantity = stock_quantity - 1,
         status = case when stock_quantity - 1 = 0 and status = 'active'
                       then 'sold_out' else status end
   where id = v_deal.id
  returning * into v_deal;

  -- backup_code is cleared so the 4 digits can be used again later.
  update public.redemptions
     set status = 'redeemed', redeemed_at = now(), backup_code = null
   where id = v_claim.id
  returning * into v_claim;

  return jsonb_build_object(
    'ok', true,
    'claim', to_jsonb(v_claim),
    'deal_title', v_deal.title,
    'stock_left', v_deal.stock_quantity
  );
end;
$$;


-- ---------------------------------------------------------------------
-- 4. Only the backend may run these functions.
-- ---------------------------------------------------------------------
revoke execute on function public.create_claim(uuid, uuid, text, boolean)
  from public, anon, authenticated;
revoke execute on function public.redeem_claim(uuid, text, text)
  from public, anon, authenticated;
grant execute on function public.create_claim(uuid, uuid, text, boolean) to service_role;
grant execute on function public.redeem_claim(uuid, text, text) to service_role;
