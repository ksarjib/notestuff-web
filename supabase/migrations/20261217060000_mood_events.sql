create table public.ns_mood_history (
 id uuid primary key default gen_random_uuid(),
 day_id uuid not null references public.my_day_posts(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 day_date date not null,
 mood text not null,
 changed_at timestamptz not null default clock_timestamp()
);
create index ns_mood_by_day on public.ns_mood_history(owner_id,day_date,changed_at desc);
alter table public.ns_mood_history enable row level security;
revoke all on public.ns_mood_history from public,anon,authenticated;
grant select on public.ns_mood_history to authenticated;
create policy "Private mood history" on public.ns_mood_history for select to authenticated using (owner_id=(select auth.uid()));

create table public.ns_mood_alerts (
 id uuid primary key default gen_random_uuid(),
 post_id uuid not null references public.social_posts(id) on delete cascade,
 sender uuid not null references public.ns_handles(id) on delete cascade,
 recipient uuid not null references public.ns_handles(id) on delete cascade,
 day_date date not null,
 mood text not null,
 changed_at timestamptz not null default clock_timestamp(),
 seen boolean not null default false
);
create index ns_inbox on public.ns_mood_alerts(recipient,changed_at desc);
create index ns_alert_post on public.ns_mood_alerts(post_id);
alter table public.ns_mood_alerts enable row level security;
revoke all on public.ns_mood_alerts from public,anon,authenticated;
grant select,update(seen) on public.ns_mood_alerts to authenticated;
create policy "Read own inbox" on public.ns_mood_alerts for select to authenticated using (recipient=(select auth.uid()));
create policy "Mark own alerts read" on public.ns_mood_alerts for update to authenticated using (recipient=(select auth.uid())) with check (recipient=(select auth.uid()) and seen);

create function public.ns_record_mood() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' and new.mood is not distinct from old.mood then return new; end if;
 if nullif(btrim(new.mood),'') is not null then
   insert into public.ns_mood_history(day_id,owner_id,day_date,mood) values(new.id,new.user_id,new.date,new.mood);
 end if;
 return new;
end $$;
revoke all on function public.ns_record_mood() from public,anon,authenticated;
create trigger ns_record_mood after insert or update of mood on public.my_day_posts for each row execute function public.ns_record_mood();

create function public.ns_publish_mood() returns trigger language plpgsql security definer set search_path='' as $$
declare day_value date; event_time timestamptz; value text:=new.content->>'mood';
begin
 if tg_op='UPDATE' then
   if new.source_id is distinct from old.source_id or new.type is distinct from old.type then
     delete from public.ns_mood_alerts where post_id=new.id;
   end if;
   if value is not distinct from (old.content->>'mood') then return new; end if;
 end if;
 if new.type is distinct from 'myday' or nullif(value,'') is null then return new; end if;
 select d.date into day_value from public.my_day_posts d where d.user_id=new.user_id and d.id=new.source_id and d.mood=value;
 if not found then return new; end if;
 if tg_op='UPDATE' then
   select h.changed_at into event_time from public.ns_mood_history h where h.day_id=new.source_id and h.mood=value and h.changed_at>=old.created_at order by h.changed_at desc limit 1;
 end if;
 event_time:=coalesce(event_time,clock_timestamp());
 insert into public.ns_mood_alerts(post_id,sender,recipient,day_date,mood,changed_at)
 select new.id,new.user_id,case when sender=new.user_id then recipient else sender end,day_value,value,event_time
 from public.ns_friends where accepted and new.user_id in (sender,recipient);
 return new;
end $$;
revoke all on function public.ns_publish_mood() from public,anon,authenticated;
create trigger ns_publish_mood after insert or update of content,source_id,type on public.social_posts for each row execute function public.ns_publish_mood();

create function public.ns_clear_friend_alerts() returns trigger language plpgsql security definer set search_path='' as $$
begin
 delete from public.ns_mood_alerts where (sender=old.sender and recipient=old.recipient) or (sender=old.recipient and recipient=old.sender);
 return old;
end $$;
revoke all on function public.ns_clear_friend_alerts() from public,anon,authenticated;
create trigger ns_clear_friend_alerts after delete on public.ns_friends for each row when (old.accepted) execute function public.ns_clear_friend_alerts();
alter publication supabase_realtime add table public.ns_mood_alerts;
notify pgrst,'reload schema';
alter policy "read social" on public.social_posts to authenticated using (
 user_id=(select auth.uid()) or user_id in (
 select case when f.sender=(select auth.uid()) then f.recipient else f.sender end from public.ns_friends f
 where f.accepted and (select auth.uid()) in (f.sender,f.recipient))
);
alter policy "read likes" on public.social_likes to authenticated using (exists(select 1 from public.social_posts p where p.id=post_id));
alter policy "read comments" on public.social_comments to authenticated using (exists(select 1 from public.social_posts p where p.id=post_id));
alter policy "own like insert" on public.social_likes to authenticated with check ((select auth.uid())=user_id and exists(select 1 from public.social_posts p where p.id=post_id));
alter policy "own comment insert" on public.social_comments to authenticated with check ((select auth.uid())=user_id and exists(select 1 from public.social_posts p where p.id=post_id));
