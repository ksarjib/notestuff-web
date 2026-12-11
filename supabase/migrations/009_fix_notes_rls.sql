-- 009_fix_notes_rls.sql
-- Break infinite recursion between notes and note_collaborators policies.
-- Drops every policy on the related tables, then recreates only safe ones.
-- Helpers are security definer so membership checks do not re-enter RLS.

do $$
declare r record;
begin
  for r in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename in ('notes', 'note_collaborators', 'note_messages')
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;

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

-- Owner can do everything. Members can read. Writers can update.
create policy "own notes" on public.notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "member read notes" on public.notes
  for select using (public.is_note_member(id));

create policy "member write notes" on public.notes
  for update using (public.can_write_note(id)) with check (public.can_write_note(id));

create policy "collab read" on public.note_collaborators
  for select using (user_id = auth.uid() or public.is_note_owner(note_id));

create policy "collab insert" on public.note_collaborators
  for insert with check (user_id = auth.uid() or public.is_note_owner(note_id));

create policy "collab update" on public.note_collaborators
  for update using (public.is_note_owner(note_id));

create policy "msg read" on public.note_messages
  for select using (public.is_note_member(note_id));

create policy "msg insert" on public.note_messages
  for insert with check (user_id = auth.uid() and public.is_note_member(note_id));

insert into public.schema_migrations (version, name)
values ('009', 'fix_notes_rls')
on conflict (version) do nothing;
