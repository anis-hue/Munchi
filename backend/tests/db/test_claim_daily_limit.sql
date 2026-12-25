-- =====================================================================
-- Munchi - Database test: claim limit per day (migration 011)
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 001-011.
--
-- It makes test users, a vendor and deals, runs create_claim, and then
-- ROLLS BACK everything, so no test data is left in the database.
-- If a check fails, the error names the check and the script stops.
-- If every check passes, the last line of the result says so.
--
-- Rule under test: a student may make up to 3 claims per calendar day
-- (Asia/Kuala_Lumpur), across all deals. Live (reserved) and redeemed
-- claims made today count. Cancelled and expired claims do not.
--
-- Note: "today" is taken from now(), which is fixed for the whole
-- transaction, so the checks are consistent even if midnight passes
-- while the script runs.
-- =====================================================================

begin;

do $$
declare
  v_day_start timestamptz :=
    (date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur')) at time zone 'Asia/Kuala_Lumpur';
  v_def text;
  v_owner  uuid := gen_random_uuid();
  v_vendor uuid := gen_random_uuid();
  s_a uuid := gen_random_uuid();  -- normal student, claims 3 then is blocked
  s_b uuid := gen_random_uuid();  -- 3 claims yesterday do not count
  s_c uuid := gen_random_uuid();  -- day-start boundary
  s_d uuid := gen_random_uuid();  -- 2 live + 1 redeemed today = blocked
  s_e uuid := gen_random_uuid();  -- 3 live claims whose hold already expired
  s_f uuid := gen_random_uuid();  -- 3 cancelled claims today do not count
  d1 uuid := gen_random_uuid();
  d2 uuid := gen_random_uuid();
  d3 uuid := gen_random_uuid();
  d4 uuid := gen_random_uuid();
  r jsonb;
begin
  -- 0. Setup guard: migration 011 must be applied.
  select pg_get_functiondef('public.create_claim(uuid,uuid,text,boolean)'::regprocedure)
    into v_def;
  if v_def not like '%Asia/Kuala_Lumpur%' then
    raise exception 'SETUP: migration 011 is not applied (create_claim has no Kuala Lumpur day rule)';
  end if;

  -- Fixtures: auth users (the sign-up trigger creates the public.users rows).
  insert into auth.users (id, email, aud, role, raw_user_meta_data) values
    (v_owner, 'owner-' || v_owner || '@example.com', 'authenticated', 'authenticated',
     '{"role":"vendor","full_name":"Test Owner"}'),
    (s_a, 'a-' || s_a || '@example.com', 'authenticated', 'authenticated',
     '{"role":"student","full_name":"Test A"}'),
    (s_b, 'b-' || s_b || '@example.com', 'authenticated', 'authenticated',
     '{"role":"student","full_name":"Test B"}'),
    (s_c, 'c-' || s_c || '@example.com', 'authenticated', 'authenticated',
     '{"role":"student","full_name":"Test C"}'),
    (s_d, 'd-' || s_d || '@example.com', 'authenticated', 'authenticated',
     '{"role":"student","full_name":"Test D"}'),
    (s_e, 'e-' || s_e || '@example.com', 'authenticated', 'authenticated',
     '{"role":"student","full_name":"Test E"}'),
    (s_f, 'f-' || s_f || '@example.com', 'authenticated', 'authenticated',
     '{"role":"student","full_name":"Test F"}');

  insert into public.vendors (id, name, category, latitude, longitude, is_active, owner_id)
  values (v_vendor, 'TEST daily limit cafe', 'cafe', 3.1200, 101.6500, true, v_owner);

  insert into public.deals (id, vendor_id, title, category, original_price, discount_pct,
                            current_price, stock_quantity, status, student_only)
  values
    (d1, v_vendor, 'TEST deal 1', 'test', 5.00, 50, 2.50, 10, 'active', false),
    (d2, v_vendor, 'TEST deal 2', 'test', 5.00, 50, 2.50, 10, 'active', false),
    (d3, v_vendor, 'TEST deal 3', 'test', 5.00, 50, 2.50, 10, 'active', false),
    (d4, v_vendor, 'TEST deal 4', 'test', 5.00, 50, 2.50, 10, 'active', false);

  -- 1. Three claims on three different deals today are allowed.
  r := public.create_claim(s_a, d1, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then raise exception 'FAIL 1a: claim 1 should succeed: %', r; end if;
  r := public.create_claim(s_a, d2, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then raise exception 'FAIL 1b: claim 2 should succeed: %', r; end if;
  r := public.create_claim(s_a, d3, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then raise exception 'FAIL 1c: claim 3 should succeed: %', r; end if;

  -- 2. The fourth claim today is blocked, even on a deal with stock left.
  r := public.create_claim(s_a, d4, 'qr-' || gen_random_uuid(), true);
  if r->>'error' is distinct from 'limit_reached' then
    raise exception 'FAIL 2: 4th claim today on another deal should be limit_reached: %', r;
  end if;

  -- 3. Blocked on the same deal too (the limit is not per deal).
  r := public.create_claim(s_a, d1, 'qr-' || gen_random_uuid(), true);
  if r->>'error' is distinct from 'limit_reached' then
    raise exception 'FAIL 3: 4th claim today on the same deal should be limit_reached: %', r;
  end if;

  -- 4. Claims made yesterday (Kuala Lumpur time) do not count today.
  --    Three redeemed claims at 23:59 yesterday, then a claim today.
  insert into public.redemptions (deal_id, student_id, qr_token, locked_price, status,
                                  created_at, redeemed_at)
  values
    (d1, s_b, 'qr-' || gen_random_uuid(), 2.50, 'redeemed', v_day_start - interval '1 minute', v_day_start - interval '1 minute'),
    (d2, s_b, 'qr-' || gen_random_uuid(), 2.50, 'redeemed', v_day_start - interval '1 minute', v_day_start - interval '1 minute'),
    (d3, s_b, 'qr-' || gen_random_uuid(), 2.50, 'redeemed', v_day_start - interval '1 minute', v_day_start - interval '1 minute');
  r := public.create_claim(s_b, d4, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then
    raise exception 'FAIL 4: yesterday''s claims should not count today: %', r;
  end if;

  -- 5. Day boundary: a claim created exactly at midnight counts, one second
  --    before midnight does not.
  insert into public.redemptions (deal_id, student_id, qr_token, locked_price, status,
                                  created_at, redeemed_at)
  values
    (d1, s_c, 'qr-' || gen_random_uuid(), 2.50, 'redeemed', v_day_start, v_day_start),
    (d2, s_c, 'qr-' || gen_random_uuid(), 2.50, 'redeemed', v_day_start - interval '1 second', v_day_start - interval '1 second');
  -- Counted today: 1 (at midnight). The claim below makes 2: allowed.
  r := public.create_claim(s_c, d3, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then
    raise exception 'FAIL 5a: 1 counted claim today + 1 new should be allowed: %', r;
  end if;
  -- Now 2 counted today; one more would be the 3rd and allowed, the 4th blocked.
  r := public.create_claim(s_c, d4, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then
    raise exception 'FAIL 5b: 2 counted claims today + 1 new should be allowed: %', r;
  end if;
  r := public.create_claim(s_c, d1, 'qr-' || gen_random_uuid(), true);
  if r->>'error' is distinct from 'limit_reached' then
    raise exception 'FAIL 5c: 3 counted claims today should be limit_reached: %', r;
  end if;

  -- 6. Live and redeemed claims made today both count.
  --    Two live (reserved) + one redeemed today = 3, so the next claim is blocked.
  insert into public.redemptions (deal_id, student_id, qr_token, locked_price, status,
                                  expires_at, created_at, redeemed_at)
  values
    (d1, s_d, 'qr-' || gen_random_uuid(), 2.50, 'reserved', now() + interval '10 minutes', now(), null),
    (d2, s_d, 'qr-' || gen_random_uuid(), 2.50, 'reserved', now() + interval '10 minutes', now(), null),
    (d3, s_d, 'qr-' || gen_random_uuid(), 2.50, 'redeemed', null, now(), now());
  r := public.create_claim(s_d, d4, 'qr-' || gen_random_uuid(), true);
  if r->>'error' is distinct from 'limit_reached' then
    raise exception 'FAIL 6: live + redeemed claims today should count: %', r;
  end if;

  -- 7. Live claims whose 10-minute hold has already passed do not count.
  --    Three expired holds created today, then a claim is allowed.
  insert into public.redemptions (deal_id, student_id, qr_token, locked_price, status,
                                  expires_at, created_at)
  values
    (d1, s_e, 'qr-' || gen_random_uuid(), 2.50, 'reserved', now() - interval '1 minute', now()),
    (d2, s_e, 'qr-' || gen_random_uuid(), 2.50, 'reserved', now() - interval '1 minute', now()),
    (d3, s_e, 'qr-' || gen_random_uuid(), 2.50, 'reserved', now() - interval '1 minute', now());
  r := public.create_claim(s_e, d4, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then
    raise exception 'FAIL 7: expired holds should not count toward the limit: %', r;
  end if;

  -- 8. Cancelled claims made today do not count.
  insert into public.redemptions (deal_id, student_id, qr_token, locked_price, status,
                                  created_at, cancelled_at)
  values
    (d1, s_f, 'qr-' || gen_random_uuid(), 2.50, 'cancelled', now(), now()),
    (d2, s_f, 'qr-' || gen_random_uuid(), 2.50, 'cancelled', now(), now()),
    (d3, s_f, 'qr-' || gen_random_uuid(), 2.50, 'cancelled', now(), now());
  r := public.create_claim(s_f, d4, 'qr-' || gen_random_uuid(), true);
  if r->>'ok' is distinct from 'true' then
    raise exception 'FAIL 8: cancelled claims should not count toward the limit: %', r;
  end if;

  raise notice 'daily claim limit: all 8 groups of checks passed';
end;
$$;

-- Shown in the SQL Editor result when every check above passed.
select 'daily claim limit: all checks passed (changes rolled back)' as result;

rollback;
