-- 008_collaboration.sql
-- Collaborators, access levels, and chat messages

create table if not exists public.note_collaborators (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text,
  access text not null default 'read' check (access in ('read', 'write')),
  created_at timestamptz default now(),
  unique (note_id, user_id)
);

create table if not exists public.note_messages (
  id uuid primary key default gen_random_uuid(),
  note_id uuid not null references public.notes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  author_name text,
  text text not null,
  created_at timestamptz default now()
);

alter table public.note_invites add column if not exists access text default 'read';

alter table public.note_collaborators enable row level security;
alter table public.note_messages enable row level security;

-- Collaborators: members can read; owner or self can insert/update
do $$ begin
  create policy "collab read" on public.note_collaborators for select using (
    auth.uid() = user_id
    or exists (select 1 from public.notes n where n.id = note_id and n.user_id = auth.uid())
    or exists (select 1 from public.note_collaborators c where c.note_id = note_collaborators.note_id and c.user_id = auth.uid())
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "collab insert" on public.note_collaborators for insert with check (
    auth.uid() = user_id
    or exists (select 1 from public.notes n where n.id = note_id and n.user_id = auth.uid())
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "collab update" on public.note_collaborators for update using (
    exists (select 1 from public.notes n where n.id = note_id and n.user_id = auth.uid())
  );
exception when duplicate_object then null; end $$;

-- Messages: anyone who can see the note can read/write chat
do $$ begin
  create policy "msg read" on public.note_messages for select using (
    exists (select 1 from public.notes n where n.id = note_id and n.user_id = auth.uid())
    or exists (select 1 from public.note_collaborators c where c.note_id = note_messages.note_id and c.user_id = auth.uid())
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "msg insert" on public.note_messages for insert with check (
    auth.uid() = user_id
    and (
      exists (select 1 from public.notes n where n.id = note_id and n.user_id = auth.uid())
      or exists (select 1 from public.note_collaborators c where c.note_id = note_messages.note_id and c.user_id = auth.uid())
    )
  );
exception when duplicate_object then null; end $$;

-- Notes: collaborators can read; write-access collaborators can update
do $$ begin
  create policy "collab read notes" on public.notes for select using (
    exists (select 1 from public.note_collaborators c where c.note_id = notes.id and c.user_id = auth.uid())
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "collab write notes" on public.notes for update using (
    exists (select 1 from public.note_collaborators c where c.note_id = notes.id and c.user_id = auth.uid() and c.access = 'write')
  );
exception when duplicate_object then null; end $$;

-- Realtime
alter publication supabase_realtime add table public.note_messages;
alter publication supabase_realtime add table public.notes;

insert into public.schema_migrations (version, name)
values ('008', 'collaboration')
on conflict (version) do nothing;
