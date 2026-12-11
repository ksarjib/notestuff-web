-- 007_invite_email.sql
-- Add share_link to invites (used by the invite flow)

alter table public.note_invites add column if not exists share_link text;

insert into public.schema_migrations (version, name)
values ('007', 'invite_email')
on conflict (version) do nothing;
