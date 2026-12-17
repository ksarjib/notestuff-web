create table public.ns_login_limits (
 key_hash text primary key, started timestamptz not null default now(), attempts integer not null default 1
);
alter table public.ns_login_limits enable row level security;
revoke all on public.ns_login_limits from public,anon,authenticated;
create function public.ns_login_target(handle text, client_key text) returns text
language plpgsql security definer set search_path='' as $$
declare k text; n int; target text;
begin
 if handle is null or length(handle)>64 or client_key is null then return null; end if;
 delete from public.ns_login_limits where started < now()-interval '10 minutes';
 foreach k in array array['client:'||client_key,'name:'||lower(trim(handle))] loop
   insert into public.ns_login_limits as l(key_hash) values(encode(sha256(convert_to(k,'UTF8')),'hex'))
    on conflict(key_hash) do update set attempts=l.attempts+1 returning attempts into n;
   if n > (case when k like 'client:%' then 40 else 12 end) then return 'limited'; end if;
 end loop;
 select u.email into target from public.ns_handles h join auth.users u on u.id=h.id
 where h.username=lower(trim(handle)) and u.deleted_at is null;
 return target;
end $$;
revoke all on function public.ns_login_target(text,text) from public,anon,authenticated;
grant execute on function public.ns_login_target(text,text) to service_role;