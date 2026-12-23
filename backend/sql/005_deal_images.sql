-- =====================================================================
-- Munchi - Module 2: Deal photos
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> New query ->
-- paste this whole file -> Run. Run it AFTER 004. Safe to re-run.
--
-- WHY: deal cards on the Browse deals page show a real food photo.
-- The vendor pastes a link (https://...) to a photo of the food.
-- The app never stores the image itself; it only stores the link.
--
-- Table touched: public.deals (one new nullable column).
-- =====================================================================

alter table public.deals add column if not exists image_url text;

-- Only allow web links, so the app never loads anything else.
alter table public.deals drop constraint if exists deals_image_url_http_check;
alter table public.deals add constraint deals_image_url_http_check
  check (image_url is null or image_url ~* '^https?://');
