-- -------------------------------------------------------------
-- Database Schema for FoundIt Lost & Found Web Application
-- -------------------------------------------------------------

-- Enable UUID extension if not enabled
create extension if not exists "uuid-ossp";

-- 1. USERS TABLE
-- Synced with auth.users using trigger functions.
create table if not exists public.users (
  id uuid references auth.users on delete cascade primary key,
  name text not null,
  email text not null unique,
  phone text,
  avatar_url text,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Index for searching users
create index if not exists idx_users_email on public.users(email);

-- 2. ITEMS TABLE
-- Stores reports of Lost and Found items.
create table if not exists public.items (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references public.users(id) on delete cascade not null,
  title text not null,
  description text not null,
  category text not null,
  type text check (type in ('Lost', 'Found')) not null,
  location text not null,
  image_url text,
  status text check (status in ('Open', 'Returned')) default 'Open' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Indexes for performance (search & filters)
create index if not exists idx_items_user_id on public.items(user_id);
create index if not exists idx_items_category on public.items(category);
create index if not exists idx_items_status on public.items(status);
create index if not exists idx_items_search on public.items using gin (to_tsvector('english', title || ' ' || description || ' ' || location));

-- 3. CLAIMS TABLE
-- Stores approval-workflow claim requests.
create table if not exists public.claims (
  id uuid default gen_random_uuid() primary key,
  item_id uuid references public.items(id) on delete cascade not null,
  claimant_id uuid references public.users(id) on delete cascade not null,
  message text not null,
  status text check (status in ('Pending', 'Approved', 'Rejected')) default 'Pending' not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  -- Ensure only one claim request per claimant per item
  constraint unique_item_claimant unique(item_id, claimant_id)
);

-- Indexes for claim requests
create index if not exists idx_claims_item_id on public.claims(item_id);
create index if not exists idx_claims_claimant_id on public.claims(claimant_id);

-- 4. SYNC TRIGGER FROM AUTH.USERS TO PUBLIC.USERS
-- Automatically creates a public user profile on signup.
create or replace function public.handle_new_user()
returns trigger as $$
declare
  default_avatar text;
begin
  -- Generate a beautiful initials avatar as a default using DiceBear
  default_avatar := 'https://api.dicebear.com/7.x/initials/svg?seed=' || new.id::text;

  insert into public.users (id, name, email, avatar_url, phone)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data->>'name', 
      new.raw_user_meta_data->>'full_name', 
      split_part(new.email, '@', 1)
    ),
    new.email,
    coalesce(new.raw_user_meta_data->>'avatar_url', default_avatar),
    coalesce(new.raw_user_meta_data->>'phone', new.phone)
  );
  return new;
end;
$$ language plpgsql security definer;

-- Drop trigger if it exists
drop trigger if exists on_auth_user_created on auth.users;

-- Create the trigger
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 5. PROFILE UPDATE TRIGGER FOR UPDATED_AT
create or replace function public.handle_update_user()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql security definer;

-- Drop trigger if it exists
drop trigger if exists on_user_profile_updated on public.users;

-- Create the trigger
create trigger on_user_profile_updated
  before update on public.users
  for each row execute procedure public.handle_update_user();
