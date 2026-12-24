-- =====================================================================
-- Munchi - Module 2: Dietary & halal tags on deals
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 005. Safe to re-run.
--
-- WHY: students filter deals at a glance (Halal, Veg, No nuts, Spicy).
-- Tags are declared by the vendor. They are not verified by Munchi.
--
-- Table touched: public.deals (one new column with a fixed list of values).
-- =====================================================================

alter table public.deals add column if not exists tags text[] not null default '{}';

alter table public.deals drop constraint if exists deals_tags_allowed_check;
alter table public.deals add constraint deals_tags_allowed_check
  check (tags <@ array['halal', 'veg', 'no_nuts', 'spicy']::text[]);
