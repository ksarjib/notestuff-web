-- 000_init_notes.sql
-- Core notes and invites tables required by the canvas.

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text default 'Untitled Note',
  canvas_data jsonb default '[]'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.note_invites (
  id uuid primary key default gen_random_uuid(),
  note_id uuid references public.notes(id) on delete cascade,
  invited_email text not null,
  invited_by uuid references auth.users(id),
  created_at timestamptz default now()
);

alter table public.notes enable row level security;
alter table public.note_invites enable row level security;

-- Policies (idempotent)
do $$ begin
  create policy "own notes" on public.notes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "own invites" on public.note_invites for all using (auth.uid() = invited_by) with check (auth.uid() = invited_by);
exception when duplicate_object then null; end $$;

create index if not exists notes_user_id_idx on public.notes (user_id);
create index if not exists notes_updated_at_idx on public.notes (updated_at desc);

-- Record this migration (table created in 002; safe to run after 002 or ignore error)
-- insert into public.schema_migrations (version, name) values ('000', 'init_notes') on conflict do nothing;
