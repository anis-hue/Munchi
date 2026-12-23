-- =====================================================================
-- Munchi - Food preferences (onboarding, skippable)
--
-- HOW TO RUN: Supabase Dashboard -> SQL Editor -> paste this file -> Run.
-- Run it AFTER 001-007. Safe to re-run.
--
-- The app's profile data lives in public.users (not a separate profiles
-- table), so the two columns are added there.
--
--   preferences            the tags the student picked (may be empty)
--   preferences_onboarded  true once the student clicked Save OR Skip,
--                          so the first-sign-in prompt is shown only once
-- =====================================================================

alter table public.users
  add column if not exists preferences text[] not null default '{}',
  add column if not exists preferences_onboarded boolean not null default false;

alter table public.users drop constraint if exists users_preferences_allowed;
alter table public.users add constraint users_preferences_allowed
  check (preferences <@ array[
    'halal', 'vegetarian', 'no_pork_lard', 'dairy_free', 'nut_free',
    'spicy', 'sweet', 'savory', 'comfort_food',
    'rice_mains', 'noodles', 'snacks_pastries', 'drinks_coffee', 'ready_to_eat', 'groceries',
    'under_rm5', 'half_off_plus', 'supper'
  ]::text[]);
