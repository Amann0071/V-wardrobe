-- ============================================================================
-- Closet Orbit — Supabase Database & Private Storage Setup (Phase 1)
-- Safe to paste and run once in: Supabase Dashboard -> SQL Editor -> New query
-- Re-running this script is safe (uses IF NOT EXISTS / DROP ... IF EXISTS).
-- ============================================================================

-- 1. Helper: keep updated_at current on every update
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- 2. Clothing items table
create table if not exists public.clothing_items (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  category text not null check (category in ('Tops', 'Bottoms', 'Outerwear', 'Shoes', 'Accessories')),
  style text not null default '' check (char_length(style) <= 40),
  color_name text not null check (char_length(trim(color_name)) between 1 and 40),
  color_hex text not null default '#d8cfc2' check (color_hex ~ '^#[0-9A-Fa-f]{6}$'),
  season text not null default 'All-Season' check (season in ('All-Season', 'Spring', 'Summer', 'Autumn', 'Winter')),
  occasion text not null default 'Casual' check (occasion in ('Casual', 'Smart Casual', 'Work', 'Formal', 'Active', 'Office', 'Party', 'Festive/Ethnic', 'Travel')),
  notes text not null default '' check (char_length(notes) <= 160),
  image_path text not null default '' check (
    image_path = '' or image_path ~ '^[0-9a-fA-F-]{36}/'
  ),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, id)
);

create index if not exists idx_clothing_items_user_created
  on public.clothing_items (user_id, created_at desc);

drop trigger if exists trg_clothing_items_updated_at on public.clothing_items;
create trigger trg_clothing_items_updated_at
  before update on public.clothing_items
  for each row execute function public.set_updated_at();

-- 3. Outfits table
create table if not exists public.outfits (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  slots jsonb not null default '{}'::jsonb check (jsonb_typeof(slots) = 'object'),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, id)
);

create index if not exists idx_outfits_user_created
  on public.outfits (user_id, created_at desc);

drop trigger if exists trg_outfits_updated_at on public.outfits;
create trigger trg_outfits_updated_at
  before update on public.outfits
  for each row execute function public.set_updated_at();

-- 4. Server-side abuse limits (100 clothing items, 50 saved outfits per user)
create or replace function public.enforce_clothing_item_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  item_count integer;
begin
  select count(*) into item_count
  from public.clothing_items
  where user_id = new.user_id;

  if item_count >= 100 then
    raise exception 'Limit reached: you can save up to 100 clothing items per account.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_clothing_items_limit on public.clothing_items;
create trigger trg_clothing_items_limit
  before insert on public.clothing_items
  for each row execute function public.enforce_clothing_item_limit();

create or replace function public.enforce_outfit_limit()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  outfit_count integer;
begin
  select count(*) into outfit_count
  from public.outfits
  where user_id = new.user_id;

  if outfit_count >= 50 then
    raise exception 'Limit reached: you can save up to 50 outfits per account.'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_outfits_limit on public.outfits;
create trigger trg_outfits_limit
  before insert on public.outfits
  for each row execute function public.enforce_outfit_limit();

-- 5. Enable Row Level Security (RLS) on every table
alter table public.clothing_items enable row level security;
alter table public.clothing_items force row level security;

alter table public.outfits enable row level security;
alter table public.outfits force row level security;

-- Lock down default grants: authenticated users only (no anon access to user rows)
revoke all on public.clothing_items from anon;
revoke all on public.outfits from anon;
grant select, insert, update, delete on public.clothing_items to authenticated;
grant select, insert, update, delete on public.outfits to authenticated;

-- RLS policies: clothing_items (read/add/edit/delete ONLY own rows)
drop policy if exists "clothing_items_select_own" on public.clothing_items;
create policy "clothing_items_select_own"
  on public.clothing_items for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "clothing_items_insert_own" on public.clothing_items;
create policy "clothing_items_insert_own"
  on public.clothing_items for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (image_path = '' or image_path like ((select auth.uid())::text || '/%'))
  );

drop policy if exists "clothing_items_update_own" on public.clothing_items;
create policy "clothing_items_update_own"
  on public.clothing_items for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (image_path = '' or image_path like ((select auth.uid())::text || '/%'))
  );

drop policy if exists "clothing_items_delete_own" on public.clothing_items;
create policy "clothing_items_delete_own"
  on public.clothing_items for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- RLS policies: outfits (read/add/edit/delete ONLY own rows)
drop policy if exists "outfits_select_own" on public.outfits;
create policy "outfits_select_own"
  on public.outfits for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "outfits_insert_own" on public.outfits;
create policy "outfits_insert_own"
  on public.outfits for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "outfits_update_own" on public.outfits;
create policy "outfits_update_own"
  on public.outfits for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "outfits_delete_own" on public.outfits;
create policy "outfits_delete_own"
  on public.outfits for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 6. PRIVATE storage bucket for clothing photos (max 512 KB, JPG/PNG/WebP only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'wardrobe-photos',
  'wardrobe-photos',
  false,
  524288,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS policies: users can ONLY access folder named <their-auth-uid>/...
drop policy if exists "wardrobe_photos_select_own" on storage.objects;
create policy "wardrobe_photos_select_own"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'wardrobe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "wardrobe_photos_insert_own" on storage.objects;
create policy "wardrobe_photos_insert_own"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'wardrobe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "wardrobe_photos_update_own" on storage.objects;
create policy "wardrobe_photos_update_own"
  on storage.objects for update
  to authenticated
  using (
    bucket_id = 'wardrobe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'wardrobe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "wardrobe_photos_delete_own" on storage.objects;
create policy "wardrobe_photos_delete_own"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'wardrobe-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
