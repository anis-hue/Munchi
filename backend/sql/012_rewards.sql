-- =============================================================================
-- 012 - Munchi reward points (Module 1, Phase 3)
--
-- Points are earned ONLY for completed orders: claims whose status is
-- 'redeemed' (the vendor scanned the QR code at the counter).
--
--   points for one completed order = 10 + 1 per whole RM saved
--   e.g. original RM 8.00, paid RM 3.00 -> saved RM 5.00 -> 10 + 5 = 15 points
--
-- No duplicates: reward_points has UNIQUE (redemption_id), so one claim can
-- earn points once, however many times the award function runs.
--
-- This file only ADDS things. It does not change the redemptions or deals
-- tables (owned by other modules), and adds no trigger to them: points are
-- recorded by sync_reward_points(), which the backend runs when the user
-- opens their profile. Safe to run more than once.
-- =============================================================================

create table if not exists public.reward_points (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.users (id) on delete cascade,
  -- The completed claim these points are for. UNIQUE = never awarded twice.
  redemption_id  uuid not null unique references public.redemptions (id) on delete cascade,
  points         integer not null check (points > 0),
  reason         text not null default 'completed_order',
  created_at     timestamptz not null default now()
);

create index if not exists reward_points_user_idx on public.reward_points (user_id);

-- -----------------------------------------------------------------------------
-- Security (Row Level Security)
-- Users may READ only their own points. Nobody can insert, change or delete
-- points from the app: only the backend (service role) through the function.
-- -----------------------------------------------------------------------------
alter table public.reward_points enable row level security;

revoke all on public.reward_points from anon, authenticated;
grant select on public.reward_points to authenticated;
grant all on public.reward_points to service_role;

drop policy if exists "Module 1: users can view own reward points" on public.reward_points;
create policy "Module 1: users can view own reward points"
  on public.reward_points for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- -----------------------------------------------------------------------------
-- sync_reward_points(user): award points for every completed claim of this
-- user that has none yet. Returns how many new awards were made.
-- ON CONFLICT DO NOTHING + the UNIQUE constraint make it safe to call often,
-- even twice at the same moment.
-- -----------------------------------------------------------------------------
create or replace function public.sync_reward_points(p_user_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_added integer;
begin
  insert into public.reward_points (user_id, redemption_id, points, reason)
  select
    r.student_id,
    r.id,
    10 + floor(greatest(d.original_price - r.locked_price, 0))::integer,
    'completed_order'
  from public.redemptions r
  join public.deals d on d.id = r.deal_id
  where r.student_id = p_user_id
    and r.status = 'redeemed'
  on conflict (redemption_id) do nothing;

  get diagnostics v_added = row_count;
  return v_added;
end;
$$;

-- Only the backend may run it (a user must not award themselves points).
revoke execute on function public.sync_reward_points(uuid) from public, anon, authenticated;
grant execute on function public.sync_reward_points(uuid) to service_role;
