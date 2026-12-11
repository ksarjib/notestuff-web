-- 006_realtime.sql
-- Enable realtime on notes so collaborators see updates

alter publication supabase_realtime add table public.notes;

insert into public.schema_migrations (version, name)
values ('006', 'realtime')
on conflict (version) do nothing;
