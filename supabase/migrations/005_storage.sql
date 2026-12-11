-- 005_storage.sql
-- Create a public bucket for postcard and canvas images.
-- Run in Supabase SQL editor, or create the bucket in Storage UI.

insert into storage.buckets (id, name, public)
values ('notestuff', 'notestuff', true)
on conflict (id) do nothing;

-- Allow authenticated users to upload to their own folder
do $$ begin
  create policy "upload own" on storage.objects
    for insert to authenticated
    with check (bucket_id = 'notestuff' and (storage.foldername(name))[1] = auth.uid()::text);
exception when duplicate_object then null; end $$;

do $$ begin
  create policy "public read" on storage.objects
    for select using (bucket_id = 'notestuff');
exception when duplicate_object then null; end $$;

insert into public.schema_migrations (version, name)
values ('005', 'storage')
on conflict (version) do nothing;
