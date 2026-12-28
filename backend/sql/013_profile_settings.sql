-- =============================================================================
-- 013 - Profile photo, food profile, settings, email sync, account deletion
--       (Module 1, Phase 4)
--
-- Adds:
--   users.avatar_url, users.deleted_at   (two new columns, nothing removed)
--   user_food_profile   allergies, price range, preferred pickup shops
--   user_settings       notification + privacy choices
--   avatars bucket      public profile photos (uploaded only by the backend)
--   sync_user_email     keeps users.email equal to the login email
--   anonymise_user      account deletion that keeps claim history for vendors
--
-- The existing users.preferences tags (sql/008, used by Browse Deals) are
-- unchanged. Every new table: Row Level Security on, users may READ only
-- their own row, all writes go through the backend. Safe to run more than once.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. New columns on users
-- ---------------------------------------------------------------------------
alter table public.users
  add column if not exists avatar_url text,
  add column if not exists deleted_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'users_avatar_url_format_check') then
    alter table public.users add constraint users_avatar_url_format_check
      check (avatar_url is null or avatar_url ~* '^https://');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Food profile (one row per user)
-- ---------------------------------------------------------------------------
create table if not exists public.user_food_profile (
  user_id           uuid primary key references public.users (id) on delete cascade,
  allergies         text[] not null default '{}',
  price_min         numeric(6, 2),
  price_max         numeric(6, 2),
  pickup_vendor_ids uuid[] not null default '{}',
  updated_at        timestamptz not null default now(),
  constraint user_food_profile_allergies_allowed check (allergies <@ array[
    'peanuts', 'tree_nuts', 'dairy', 'eggs', 'gluten', 'soy', 'seafood', 'shellfish', 'sesame'
  ]::text[]),
  constraint user_food_profile_price_range check (
    (price_min is null or price_min >= 0)
    and (price_max is null or price_max > 0)
    and (price_min is null or price_max is null or price_min <= price_max)
  ),
  constraint user_food_profile_pickup_limit check (cardinality(pickup_vendor_ids) <= 20)
);

-- ---------------------------------------------------------------------------
-- 3. Settings (one row per user)
-- Notifications are stored for later: Munchi does not send any yet.
-- ---------------------------------------------------------------------------
create table if not exists public.user_settings (
  user_id                      uuid primary key references public.users (id) on delete cascade,
  notify_new_deals             boolean not null default true,
  notify_order_updates         boolean not null default true,
  notify_promotions            boolean not null default false,
  personalised_recommendations boolean not null default true,
  updated_at                   timestamptz not null default now()
);

drop trigger if exists user_food_profile_set_updated_at on public.user_food_profile;
create trigger user_food_profile_set_updated_at
  before update on public.user_food_profile
  for each row execute function public.set_updated_at();

drop trigger if exists user_settings_set_updated_at on public.user_settings;
create trigger user_settings_set_updated_at
  before update on public.user_settings
  for each row execute function public.set_updated_at();

-- Security: read own row only; no writes from the app.
alter table public.user_food_profile enable row level security;
alter table public.user_settings enable row level security;

revoke all on public.user_food_profile, public.user_settings from anon, authenticated;
grant select on public.user_food_profile, public.user_settings to authenticated;
grant all on public.user_food_profile, public.user_settings to service_role;

drop policy if exists "Module 1: users can view own food profile" on public.user_food_profile;
create policy "Module 1: users can view own food profile"
  on public.user_food_profile for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Module 1: users can view own settings" on public.user_settings;
create policy "Module 1: users can view own settings"
  on public.user_settings for select to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 4. Profile photos bucket. Public to READ (photos are shown in the app);
-- the backend is the only writer (service role), so there is no upload
-- policy for app users. Max 2 MB, images only.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- 5. Keep users.email in step with the login email.
-- Supabase changes auth.users.email only after the user confirms the new
-- address. Student verification belongs to a @student.usm.my address, so
-- moving to any other address removes the verified status.
-- ---------------------------------------------------------------------------
create or replace function public.sync_user_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.users
    set email = new.email,
        verification_status = case
          when lower(new.email) like '%@student.usm.my' then verification_status
          else 'unverified'
        end,
        is_student_verified = case
          when lower(new.email) like '%@student.usm.my' then is_student_verified
          else false
        end
    where id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function public.sync_user_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.sync_user_email();

-- ---------------------------------------------------------------------------
-- 6. Account deletion (anonymise). Personal details are erased; the users
-- row stays so vendors' claim history and sales totals do not change.
-- The backend then deletes the login (auth user).
-- ---------------------------------------------------------------------------
create or replace function public.anonymise_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.users
  set full_name = 'Deleted user',
      email = 'deleted-' || p_user_id::text || '@deleted.munchi.invalid',
      phone = null,
      avatar_url = null,
      preferences = '{}',
      account_status = 'suspended',
      deleted_at = now()
  where id = p_user_id and deleted_at is null;

  if not found then
    raise exception 'User not found or already deleted';
  end if;

  delete from public.user_food_profile where user_id = p_user_id;
  delete from public.user_settings where user_id = p_user_id;
  update public.student_verifications set usm_email = 'deleted' where user_id = p_user_id;
end;
$$;

revoke execute on function public.anonymise_user(uuid) from public, anon, authenticated;
grant execute on function public.anonymise_user(uuid) to service_role;
