alter table public.my_day_posts drop constraint my_day_posts_user_id_date_key;
do $$
declare t text;
begin
 foreach t in array array['my_day_posts','social_posts','social_likes','social_comments','ns_mood_history','ns_mood_alerts'] loop
 execute format('alter table public.%I add column deleted_at timestamptz',t);
 execute format('create policy live_only on public.%I as restrictive for all using (deleted_at is null) with check (deleted_at is null)',t);
 end loop;
end $$;
create unique index live_day_per_date on public.my_day_posts(user_id,date) where deleted_at is null;

create function public.ns_archive_day(day_key uuid) returns void language plpgsql security definer set search_path='' as $$
declare d date; who uuid:=auth.uid(); stamp timestamptz:=now(); ids uuid[];
begin
 update public.my_day_posts set deleted_at=stamp,shared_to_social=false where id=day_key and user_id=who and deleted_at is null returning date into d;
 if not found then raise exception 'Day unavailable'; end if;
 with changed as (update public.social_posts set deleted_at=stamp where user_id=who and type='myday' and deleted_at is null and (source_id=day_key or (source_id is null and content->>'date'=d::text)) returning id)
 select array_agg(id) into ids from changed;
 update public.social_comments set deleted_at=stamp where post_id=any(ids);
 update public.social_likes set deleted_at=stamp where post_id=any(ids);
 update public.ns_mood_alerts set deleted_at=stamp where post_id=any(ids);
 update public.ns_mood_history set deleted_at=stamp where day_id=day_key;
end $$;
revoke all on function public.ns_archive_day(uuid) from public,anon;
grant execute on function public.ns_archive_day(uuid) to authenticated;

create table public.ns_audio_rooms(
 note_id uuid primary key references public.notes(id) on delete cascade,
 room uuid not null, host_id uuid not null, guest_id uuid,
 offer text not null, answer text, touched timestamptz not null default now());
alter table public.ns_audio_rooms enable row level security;
revoke all on public.ns_audio_rooms from public, anon, authenticated;
create function public.ns_audio(nid uuid, action text, token uuid default null, sdp text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r public.ns_audio_rooms;
begin
 if u is null or public.is_note_member(nid) is not true then raise exception 'Note membership required'; end if;
 if length(sdp)>50000 then raise exception 'Invalid connection'; end if;
 delete from public.ns_audio_rooms where touched<now()-interval '75 seconds';
 if action='offer' then
 insert into public.ns_audio_rooms(note_id,host_id,room,offer) values(nid,u,token,sdp) on conflict do nothing;
 if not found then raise exception 'A call is already open'; end if;
 elsif action='answer' then
 update public.ns_audio_rooms set guest_id=u,answer=sdp where note_id=nid and room=token and guest_id is null and host_id<>u;
 if not found then raise exception 'Call unavailable'; end if;
 elsif action='leave' then
 delete from public.ns_audio_rooms where note_id=nid and room=token and u in (host_id,guest_id);
 return null;
 elsif action='poll' then
 update public.ns_audio_rooms set touched=now() where note_id=nid and room=token and host_id=u;
 end if;
 select * into r from public.ns_audio_rooms where note_id=nid;
 if not found then return null; end if;
 return jsonb_build_object('token',r.room,'busy',r.guest_id is not null,'mine',r.host_id=u,
 'offer',case when action='join' and r.guest_id is null and r.host_id<>u then r.offer end,
 'answer',case when r.host_id=u then r.answer end);
end $$;
revoke all on function public.ns_audio(uuid,text,uuid,text) from public,anon;
grant execute on function public.ns_audio(uuid,text,uuid,text) to authenticated;