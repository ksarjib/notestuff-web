-- 010_chat_images.sql
-- Allow images in collaboration chat

alter table public.note_messages add column if not exists image_url text;

insert into public.schema_migrations (version, name)
values ('010', 'chat_images')
on conflict (version) do nothing;
