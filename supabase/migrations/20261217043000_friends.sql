begin;
create table public.ns_handles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username = lower(username) and length(username)>0)
);
alter table public.ns_handles enable row level security;
revoke all on public.ns_handles from anon, authenticated, public;
grant select on public.ns_handles to authenticated;
create policy "Members find usernames" on public.ns_handles for select to authenticated using (true);

create function public.ns_claim_handle() returns trigger language plpgsql security definer set search_path='' as $$
declare handle text := lower(btrim(new.raw_user_meta_data->>'username'));
begin
  if handle is null or handle !~ '^[a-z0-9][a-z0-9_.-]{2,29}$' then
    raise exception 'Invalid username';
  end if;
  insert into public.ns_handles(id,username) values(new.id,handle);
  return new;
end $$;
revoke all on function public.ns_claim_handle() from public,anon,authenticated;
create trigger ns_signup after insert on auth.users for each row execute function public.ns_claim_handle();

-- Reserve each distinct prefix before allocating suffixes to duplicates.
do $$
declare account record; candidate text; suffix integer;
begin
  for account in
    with names as (
      select id,created_at,coalesce(nullif(lower(split_part(email,'@',1)),''),'member') as base
      from auth.users where deleted_at is null
    )
    select id,base from names
    order by row_number() over(partition by base order by created_at,id),created_at,id
  loop
    candidate:=account.base;
    suffix:=1;
    while exists(select 1 from public.ns_handles where username=candidate) loop
      suffix:=suffix+1;
      candidate:=account.base||'_'||suffix;
    end loop;
    insert into public.ns_handles values(account.id,candidate);
  end loop;
end $$;

create function public.ns_available(handle text) returns boolean
language sql stable security definer set search_path='' as $$
  select lower(btrim(handle)) ~ '^[a-z0-9][a-z0-9_.-]{2,29}$'
    and not exists(select 1 from public.ns_handles where username=lower(btrim(handle)));
$$;
revoke all on function public.ns_available(text) from public;
grant execute on function public.ns_available(text) to anon,authenticated;

create table public.ns_friends (
  sender uuid not null references public.ns_handles(id) on delete cascade,
  recipient uuid not null references public.ns_handles(id) on delete cascade,
  accepted boolean not null default false,
  primary key(sender,recipient),
  check (sender<>recipient)
);
create unique index ns_one_pair on public.ns_friends(least(sender,recipient),greatest(sender,recipient));
create index ns_incoming on public.ns_friends(recipient);
alter table public.ns_friends enable row level security;
revoke all on public.ns_friends from anon,authenticated,public;
grant select,delete,insert(sender,recipient),update(accepted) on public.ns_friends to authenticated;
create policy "Participants see requests" on public.ns_friends for select to authenticated
 using ((select auth.uid()) in (sender,recipient));
create policy "Send pending only" on public.ns_friends for insert to authenticated
 with check ((select auth.uid())=sender and not accepted);
create policy "Recipient accepts" on public.ns_friends for update to authenticated
 using ((select auth.uid())=recipient and not accepted)
 with check ((select auth.uid())=recipient and accepted);
create policy "Cancel decline or unfriend" on public.ns_friends for delete to authenticated
 using ((select auth.uid()) in (sender,recipient));
notify pgrst,'reload schema';
commit;