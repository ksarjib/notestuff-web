-- 009_fix_notes_rls.sql
-- Break infinite recursion between notes and note_collaborators policies.
-- Security-definer helpers bypass RLS for membership checks only.

create or replace function public.is_note_owner(nid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.notes where id = nid and user_id = auth.uid()
  );
$$;

create or replace function public.is_note_member(nid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.is_note_owner(nid)
    or exists (
      select 1 from public.note_collaborators
      where note_id = nid and user_id = auth.uid()
    );
$$;

create or replace function public.can_write_note(nid uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select public.is_note_owner(nid)
    or exists (
      select 1 from public.note_collaborators
      where note_id = nid and user_id = auth.uid() and access = 'write'
    );
$$;

-- Drop the recursive policies
drop policy if exists "collab read" on public.note_collaborators;
drop policy if exists "collab insert" on public.note_collaborators;
drop policy if exists "collab update" on public.note_collaborators;
drop policy if exists "msg read" on public.note_messages;
drop policy if exists "msg insert" on public.note_messages;
drop policy if exists "collab read notes" on public.notes;
drop policy if exists "collab write notes" on public.notes;

-- Notes: owner (existing "own notes") plus members via helper (no RLS loop)
do $$ begin
  create policy "member read notes" on public.notes
    for select using (public.is_note_member(id));
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "member write notes" on public.notes
    for update using (public.can_write_note(id))
    with check (public.can_write_note(id));
exception when duplicate_object then null; end $$;

-- Collaborators: no self-reference
do $$ begin
  create policy "collab read" on public.note_collaborators
    for select using (
      user_id = auth.uid()
      or public.is_note_owner(note_id)
      or public.is_note_member(note_id)
    );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "collab insert" on public.note_collaborators
    for insert with check (
      user_id = auth.uid()
      or public.is_note_owner(note_id)
    );
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "collab update" on public.note_collaborators
    for update using (public.is_note_owner(note_id));
exception when duplicate_object then null; end $$;

-- Messages
do $$ begin
  create policy "msg read" on public.note_messages
    for select using (public.is_note_member(note_id));
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "msg insert" on public.note_messages
    for insert with check (
      user_id = auth.uid() and public.is_note_member(note_id)
    );
exception when duplicate_object then null; end $$;

insert into public.schema_migrations (version, name)
values ('009', 'fix_notes_rls')
on conflict (version) do nothing;
