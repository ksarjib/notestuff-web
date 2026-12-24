-- Server-owned grants. Only a digest of the random secret is stored.
create table public.ns_note_grants(
 digest bytea primary key,
 note_id uuid not null references public.notes(id) on delete cascade,
 issuer uuid not null references auth.users(id) on delete cascade,
 permission text not null check(permission in ('read','write')),
 recipient text,
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '7 days',
 dispatched_at timestamptz
);
create index ns_note_grants_by_note on public.ns_note_grants(note_id,issuer);
alter table public.ns_note_grants enable row level security;
revoke all on public.ns_note_grants from public,anon,authenticated;
alter policy "collab insert" on public.note_collaborators with check(public.is_note_owner(note_id));
create policy ns_invite_owner on public.note_invites as restrictive for all
 using(public.is_note_owner(note_id)) with check(public.is_note_owner(note_id));
create function public.ns_keep_note_owner() returns trigger language plpgsql set search_path='' as $$
begin
 if new.user_id is distinct from old.user_id and current_user in ('authenticated','anon') then
   raise exception 'Note ownership cannot be reassigned';
 end if;
 return new;
end $$;
create trigger ns_keep_note_owner before update of user_id on public.notes for each row execute function public.ns_keep_note_owner();

create function public.ns_issue_link(nid uuid, mode text, destination text default null)
returns text language plpgsql security definer set search_path='' as $$
declare secret text:=gen_random_uuid()::text; who uuid:=auth.uid();
begin
 if who is null or public.is_note_owner(nid) is not true or mode not in ('read','write') then raise exception 'Only the owner can invite'; end if;
 if destination is not null then
   destination:=lower(btrim(destination));
   if length(destination)>254 or destination !~ '^[^[:space:]@,;]+@[^[:space:]@,;]+[.][^[:space:]@,;]+$' then raise exception 'Invalid email'; end if;
   perform pg_advisory_xact_lock(hashtext(who::text));
   if (select count(*) from public.ns_note_grants where issuer=who and recipient is not null and created_at>now()-interval '1 hour')>=30 then raise exception 'Please try later'; end if;
 end if;
 delete from public.ns_note_grants where note_id=nid and expires_at<=now();
 insert into public.ns_note_grants(digest,note_id,issuer,permission,recipient)
 values(sha256(convert_to(secret,'UTF8')),nid,who,mode,destination);
 return secret;
end $$;

create function public.ns_open_note(nid uuid, secret text default null)
returns text language plpgsql security definer set search_path='' as $$
declare who uuid:=auth.uid(); role_name text;
begin
 if who is null then raise exception 'Sign in required'; end if;
 if public.is_note_owner(nid) then return 'owner'; end if;
 select access into role_name from public.note_collaborators where note_id=nid and user_id=who;
 if found then return role_name; end if;
 select g.permission into role_name from public.ns_note_grants g
 join public.notes n on n.id=g.note_id and n.user_id=g.issuer
 join auth.users u on u.id=who
 where g.note_id=nid and g.digest=sha256(convert_to(secret,'UTF8')) and g.expires_at>now()
 and (g.recipient is null or (u.email_confirmed_at is not null and lower(u.email)=g.recipient)) for update of g;
 if not found then raise exception 'Invitation unavailable'; end if;
 insert into public.note_collaborators(note_id,user_id,access) values(nid,who,role_name) on conflict(note_id,user_id) do nothing;
 select access into role_name from public.note_collaborators where note_id=nid and user_id=who;
 return role_name;
end $$;

create function public.ns_dispatch_invite(nid uuid,secret text) returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 update public.ns_note_grants g set dispatched_at=now() from public.notes n
 where g.note_id=nid and n.id=nid and g.issuer=auth.uid() and g.issuer=n.user_id and g.recipient is not null
 and g.digest=sha256(convert_to(secret,'UTF8')) and g.dispatched_at is null and g.expires_at>now()
 returning jsonb_build_object('recipient',g.recipient,'permission',g.permission,'title',n.title) into result;
 if result is null then raise exception 'Invitation unavailable'; end if;
 return result;
end $$;
create function public.ns_disable_links(nid uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 if public.is_note_owner(nid) is not true then raise exception 'Owner required'; end if;
 update public.ns_note_grants set expires_at=now() where note_id=nid and expires_at>now();
end $$;
revoke all on function public.ns_issue_link(uuid,text,text),public.ns_open_note(uuid,text),public.ns_dispatch_invite(uuid,text),public.ns_disable_links(uuid) from public,anon;
grant execute on function public.ns_issue_link(uuid,text,text),public.ns_open_note(uuid,text),public.ns_dispatch_invite(uuid,text),public.ns_disable_links(uuid) to authenticated;