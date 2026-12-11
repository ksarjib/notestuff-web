-- Run this in the Supabase SQL editor

-- My Day posts (one per user per day)
create table if not exists public.my_day_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null default current_date,
  mood text default 'creative',
  note text default '',
  image_url text,
  template text default 'stamp',
  shared_to_social boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (user_id, date)
);

-- Social posts (shared My Day or canvas snapshots)
create table if not exists public.social_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('myday', 'canvas')),
  source_id uuid,
  title text,
  content jsonb,
  image_url text,
  created_at timestamptz default now()
);

-- Enable RLS
alter table public.my_day_posts enable row level security;
alter table public.social_posts enable row level security;

-- Policies
create policy "own my_day" on public.my_day_posts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "read social" on public.social_posts for select using (true);
create policy "own social insert" on public.social_posts for insert with check (auth.uid() = user_id);
create policy "own social update" on public.social_posts for update using (auth.uid() = user_id);
create policy "own social delete" on public.social_posts for delete using (auth.uid() = user_id);

create index if not exists social_posts_created_at_idx on public.social_posts (created_at desc);

-- Record this migration
insert into public.schema_migrations (version, name)
values ('001', 'my_day_and_social')
on conflict (version) do nothing;
