-- 002_schema_migrations.sql
-- Tracks which migrations have been applied.

create table if not exists public.schema_migrations (
  version text primary key,
  name text,
  applied_at timestamptz default now()
);

-- Seed already-known versions if the tables exist
insert into public.schema_migrations (version, name)
values
  ('000', 'init_notes'),
  ('001', 'my_day_and_social'),
  ('002', 'schema_migrations')
on conflict (version) do nothing;
