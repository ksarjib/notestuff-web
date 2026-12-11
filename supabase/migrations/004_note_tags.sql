-- 004_note_tags.sql
-- Simple tags on notes

alter table public.notes add column if not exists tags text[] default '{}';

create index if not exists notes_tags_idx on public.notes using gin (tags);

insert into public.schema_migrations (version, name)
values ('004', 'note_tags')
on conflict (version) do nothing;
