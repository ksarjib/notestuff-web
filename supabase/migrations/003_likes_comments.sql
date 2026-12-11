-- 003_likes_comments.sql
-- Likes and comments on social posts

create table if not exists public.social_likes (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz default now(),
  unique (post_id, user_id)
);

create table if not exists public.social_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.social_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  created_at timestamptz default now()
);

alter table public.social_likes enable row level security;
alter table public.social_comments enable row level security;

do $$ begin
  create policy "read likes" on public.social_likes for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "own like insert" on public.social_likes for insert with check (auth.uid() = user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "own like delete" on public.social_likes for delete using (auth.uid() = user_id);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "read comments" on public.social_comments for select using (true);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "own comment insert" on public.social_comments for insert with check (auth.uid() = user_id);
exception when duplicate_object then null; end $$;
do $$ begin
  create policy "own comment delete" on public.social_comments for delete using (auth.uid() = user_id);
exception when duplicate_object then null; end $$;

create index if not exists social_likes_post_idx on public.social_likes (post_id);
create index if not exists social_comments_post_idx on public.social_comments (post_id, created_at);

insert into public.schema_migrations (version, name)
values ('003', 'likes_comments')
on conflict (version) do nothing;
