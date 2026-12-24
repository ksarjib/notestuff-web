alter table public.ns_handles
  add column bio text not null default '' check (char_length(bio)<=160),
  add column avatar text check (octet_length(avatar)<=90000 and avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$');
grant update(bio,avatar) on public.ns_handles to authenticated;
create policy "Members edit only their own profile" on public.ns_handles
  for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);
notify pgrst,'reload schema';