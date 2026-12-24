-- =====================================================================
-- Munchi - Database test: sold out, wrong vendor, double scan
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 001-011.
--
-- It makes test users, two vendors and deals, runs create_claim and
-- redeem_claim, and then ROLLS BACK everything, so no test data is left.
-- If a check fails, the error names the check and the script stops.
-- If every check passes, the result line says so.
--
-- Rules under test:
--   * Sold out: a claim reserves nothing, so several live claims can
--     exist for one item. The first redemption takes the last item; any
--     later redemption is refused with "sold_out" and stays reserved.
--     Once the deal is sold out, new claims get "deal_unavailable".
--   * Wrong vendor: a vendor can only redeem claims on its own deals.
--     Another vendor gets "not_found" (the same answer as no claim),
--     and the claim and the stock are not changed.
--   * Double scan: a claim can be redeemed once. A second scan of the
--     QR token gives "already_redeemed", and the 4-digit code no longer
--     works after redemption ("not_found"). Stock goes down only once.
--
-- Note: a true race (two scans at the same instant) cannot be shown in
-- one transaction. redeem_claim locks the claim row (FOR UPDATE), which
-- is what stops a real race; this file checks the outcome of the
-- second scan after the first has finished.
-- =====================================================================

begin;

do $$
declare
  v_def   text;
  v_owner uuid := gen_random_uuid();
  v_v1    uuid := gen_random_uuid();  -- the shop that owns the deals
  v_v2    uuid := gen_random_uuid();  -- another shop
  s1 uuid := gen_random_uuid();
  s2 uuid := gen_random_uuid();
  s3 uuid := gen_random_uuid();
  s4 uuid := gen_random_uuid();
  s5 uuid := gen_random_uuid();
  s6 uuid := gen_random_uuid();
  dZ uuid := gen_random_uuid();  -- stock 0, status active
  dA uuid := gen_random_uuid();  -- stock 1: sold out test
  dB uuid := gen_random_uuid();  -- stock 5: double scan test
  dC uuid := gen_random_uuid();  -- stock 5: wrong vendor test
  r  jsonb;
  rr jsonb;
  r_a1 jsonb; r_a2 jsonb;
  r_b  jsonb;
  r_c  jsonb;
  q_a1 text := 'qr-' || gen_random_uuid();
  q_a2 text := 'qr-' || gen_random_uuid();
  q_b  text := 'qr-' || gen_random_uuid();
  q_c  text := 'qr-' || gen_random_uuid();
  v_stock  int;
  v_status text;
  v_claim_status text;
begin
  -- 0. Setup guard: migrations 007 and 011 must be applied.
  select pg_get_functiondef('public.create_claim(uuid,uuid,text,boolean)'::regprocedure)
    into v_def;
  if v_def not like '%Asia/Kuala_Lumpur%' then
    raise exception 'SETUP: migration 011 is not applied';
  end if;
  if to_regprocedure('public.redeem_claim(uuid,text,text)') is null then
    raise exception 'SETUP: redeem_claim is missing (migration 007 not applied)';
  end if;

  -- Fixtures: auth users (the sign-up trigger creates the public.users rows).
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (v_owner, 'owner-' || v_owner || '@example.com', 'authenticated', 'authenticated',
     '{"role":"vendor","full_name":"Test Owner"}'),
    (s1, 's1-' || s1 || '@example.com', 'authenticated', 'authenticated', '{"role":"student","full_name":"Test S1"}'),
    (s2, 's2-' || s2 || '@example.com', 'authenticated', 'authenticated', '{"role":"student","full_name":"Test S2"}'),
    (s3, 's3-' || s3 || '@example.com', 'authenticated', 'authenticated', '{"role":"student","full_name":"Test S3"}'),
    (s4, 's4-' || s4 || '@example.com', 'authenticated', 'authenticated', '{"role":"student","full_name":"Test S4"}'),
    (s5, 's5-' || s5 || '@example.com', 'authenticated', 'authenticated', '{"role":"student","full_name":"Test S5"}'),
    (s6, 's6-' || s6 || '@example.com', 'authenticated', 'authenticated', '{"role":"student","full_name":"Test S6"}');

  insert into public.vendors (id, name, category, latitude, longitude, is_active, owner_id) values
    (v_v1, 'TEST shop one', 'cafe', 3.1200, 101.6500, true, v_owner),
    (v_v2, 'TEST shop two', 'cafe', 3.1210, 101.6510, true, v_owner);

  insert into public.deals (id, vendor_id, title, category, original_price, discount_pct,
                            current_price, stock_quantity, status, student_only)
  values
    (dZ, v_v1, 'TEST zero stock', 'test', 5.00, 50, 2.50, 0, 'active', false),
    (dA, v_v1, 'TEST one left',   'test', 5.00, 50, 2.50, 1, 'active', false),
    (dB, v_v1, 'TEST double scan','test', 5.00, 50, 2.50, 5, 'active', false),
    (dC, v_v1, 'TEST wrong vendor','test', 5.00, 50, 2.50, 5, 'active', false);

  -- ===================================================================
  -- SOLD OUT
  -- ===================================================================

  -- S1. A deal with no stock refuses a new claim.
  r := public.create_claim(s1, dZ, 'qr-' || gen_random_uuid(), true);
  if r->>'error' is distinct from 'sold_out' then
    raise exception 'FAIL S1: a deal with stock 0 should refuse the claim with sold_out: %', r;
  end if;

  -- S2. Two students can both claim the last item (a claim reserves nothing).
  r_a1 := public.create_claim(s1, dA, q_a1, true);
  if r_a1->>'ok' is distinct from 'true' then
    raise exception 'FAIL S2a: first claim on the last item should succeed: %', r_a1;
  end if;
  r_a2 := public.create_claim(s2, dA, q_a2, true);
  if r_a2->>'ok' is distinct from 'true' then
    raise exception 'FAIL S2b: second claim on the last item should also succeed: %', r_a2;
  end if;
  select stock_quantity into v_stock from public.deals where id = dA;
  if v_stock <> 1 then
    raise exception 'FAIL S2c: claims must not change stock; expected 1, got %', v_stock;
  end if;

  -- S3. The first redemption takes the last item and marks the deal sold out.
  rr := public.redeem_claim(v_v1, q_a1, null);
  if rr->>'ok' is distinct from 'true' or (rr->>'stock_left')::int <> 0 then
    raise exception 'FAIL S3: first redemption should succeed with stock_left 0: %', rr;
  end if;
  select status into v_status from public.deals where id = dA;
  if v_status <> 'sold_out' then
    raise exception 'FAIL S3b: deal should become sold_out, got %', v_status;
  end if;

  -- S4. The second student's redemption is refused, and their claim stays reserved.
  rr := public.redeem_claim(v_v1, q_a2, null);
  if rr->>'error' is distinct from 'sold_out' then
    raise exception 'FAIL S4a: redeeming the second claim should be sold_out: %', rr;
  end if;
  select status into v_claim_status from public.redemptions
   where id = (r_a2->'claim'->>'id')::uuid;
  if v_claim_status <> 'reserved' then
    raise exception 'FAIL S4b: refused claim should stay reserved, got %', v_claim_status;
  end if;

  -- S5. Once the deal is sold out, a new claim is refused as deal_unavailable.
  r := public.create_claim(s3, dA, 'qr-' || gen_random_uuid(), true);
  if r->>'error' is distinct from 'deal_unavailable' then
    raise exception 'FAIL S5: a sold out deal should refuse new claims with deal_unavailable: %', r;
  end if;

  -- ===================================================================
  -- DOUBLE SCAN
  -- ===================================================================

  -- D1. One claim on dB, scanned twice by QR.
  r_b := public.create_claim(s4, dB, q_b, true);
  if r_b->>'ok' is distinct from 'true' then
    raise exception 'FAIL D0: setup claim should succeed: %', r_b;
  end if;
  rr := public.redeem_claim(v_v1, q_b, null);
  if rr->>'ok' is distinct from 'true' or (rr->>'stock_left')::int <> 4 then
    raise exception 'FAIL D1a: first scan should succeed with stock_left 4: %', rr;
  end if;
  rr := public.redeem_claim(v_v1, q_b, null);
  if rr->>'error' is distinct from 'already_redeemed' then
    raise exception 'FAIL D1b: second scan of the same QR should be already_redeemed: %', rr;
  end if;
  select stock_quantity into v_stock from public.deals where id = dB;
  if v_stock <> 4 then
    raise exception 'FAIL D1c: a double scan must take stock only once; expected 4, got %', v_stock;
  end if;

  -- D2. After redemption, the 4-digit code no longer works.
  r_b := public.create_claim(s5, dB, 'qr-' || gen_random_uuid(), true);
  rr := public.redeem_claim(v_v1, null, (r_b->'claim'->>'backup_code'));
  if rr->>'ok' is distinct from 'true' then
    raise exception 'FAIL D2a: redeeming a fresh claim by code should succeed: %', rr;
  end if;
  rr := public.redeem_claim(v_v1, null, (r_b->'claim'->>'backup_code'));
  if rr->>'error' is distinct from 'not_found' then
    raise exception 'FAIL D2b: the code of a redeemed claim should no longer work (not_found): %', rr;
  end if;
  select stock_quantity into v_stock from public.deals where id = dB;
  if v_stock <> 3 then
    raise exception 'FAIL D2c: stock should be 3 after two real redemptions, got %', v_stock;
  end if;

  -- ===================================================================
  -- WRONG VENDOR
  -- ===================================================================

  -- W0. A claim on shop one's deal.
  r_c := public.create_claim(s6, dC, q_c, true);
  if r_c->>'ok' is distinct from 'true' then
    raise exception 'FAIL W0: setup claim should succeed: %', r_c;
  end if;

  -- W1. Shop two cannot redeem shop one's claim by QR token.
  rr := public.redeem_claim(v_v2, q_c, null);
  if rr->>'error' is distinct from 'not_found' then
    raise exception 'FAIL W1a: another shop should get not_found for a QR token: %', rr;
  end if;
  -- W2. Nor by the 4-digit code.
  rr := public.redeem_claim(v_v2, null, (r_c->'claim'->>'backup_code'));
  if rr->>'error' is distinct from 'not_found' then
    raise exception 'FAIL W2: another shop should get not_found for a 4-digit code: %', rr;
  end if;
  -- W3. The refused attempts change nothing: claim still reserved, stock still 5.
  select status into v_claim_status from public.redemptions
   where id = (r_c->'claim'->>'id')::uuid;
  select stock_quantity into v_stock from public.deals where id = dC;
  if v_claim_status <> 'reserved' or v_stock <> 5 then
    raise exception 'FAIL W3: refused redemption changed state (claim %, stock %)', v_claim_status, v_stock;
  end if;
  -- W4. The right shop can still redeem it.
  rr := public.redeem_claim(v_v1, q_c, null);
  if rr->>'ok' is distinct from 'true' then
    raise exception 'FAIL W4: the owning shop should still be able to redeem: %', rr;
  end if;

  raise notice 'sold out, wrong vendor and double scan: all checks passed';
end;
$$;

-- Shown in the SQL Editor result when every check above passed.
select 'sold out, wrong vendor and double scan: all checks passed (changes rolled back)' as result;

rollback;
