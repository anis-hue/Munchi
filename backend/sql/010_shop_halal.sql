-- =====================================================================
-- Munchi - Halal set per shop (vendor), with a per-deal override
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 009. Safe to re-run.
--
-- RULES:
--   * A vendor marks the whole shop halal (vendors.is_halal). Its deals
--     inherit that, so the vendor does not tag every product.
--   * Each deal can override the shop: halal_choice is
--       null          -> follow the shop (the default)
--       'halal'       -> halal, even if the shop is not
--       'not_halal'   -> not halal, even if the shop is halal
--   * The halal tag is never stored in deals.tags any more. The backend
--     adds it to the tags it sends out, worked out on every read
--     (backend/routers/deals.py: effective_tags). Nothing is copied when
--     the shop setting changes.
--
-- Existing deals that were tagged halal keep that choice (halal_choice
-- becomes 'halal' and the 'halal' tag is removed from deals.tags).
-- =====================================================================

alter table public.vendors add column if not exists is_halal boolean not null default false;

alter table public.deals add column if not exists halal_choice text;

alter table public.deals drop constraint if exists deals_halal_choice_check;
alter table public.deals add constraint deals_halal_choice_check
  check (halal_choice is null or halal_choice in ('halal', 'not_halal'));

-- Move the old halal tag into halal_choice.
update public.deals
   set halal_choice = 'halal'
 where 'halal' = any (tags) and halal_choice is null;

update public.deals
   set tags = array_remove(tags, 'halal')
 where 'halal' = any (tags);

alter table public.deals drop constraint if exists deals_tags_allowed_check;
alter table public.deals add constraint deals_tags_allowed_check
  check (tags <@ array['veg', 'no_nuts', 'spicy']::text[]);
