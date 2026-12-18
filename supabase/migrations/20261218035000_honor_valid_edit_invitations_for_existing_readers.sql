CREATE OR REPLACE FUNCTION public.ns_open_note(nid uuid, secret text DEFAULT NULL::text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $function$
declare who uuid:=auth.uid(); existing_role text; invited_role text;
begin
 if who is null then raise exception 'Sign in required'; end if;
 if public.is_note_owner(nid) then return 'owner'; end if;
 select access into existing_role from public.note_collaborators where note_id=nid and user_id=who;
 if existing_role='write' or (existing_role='read' and nullif(secret,'') is null) then return existing_role; end if;
 select g.permission into invited_role from public.ns_note_grants g
 join public.notes n on n.id=g.note_id and n.user_id=g.issuer
 join auth.users u on u.id=who
 where g.note_id=nid and g.digest=sha256(convert_to(secret,'UTF8')) and g.expires_at>now()
 and (g.recipient is null or (u.email_confirmed_at is not null and lower(u.email)=g.recipient)) for update of g;
 if not found then
   if existing_role='read' then return existing_role; end if;
   raise exception 'Invitation unavailable';
 end if;
 insert into public.note_collaborators as c(note_id,user_id,access) values(nid,who,invited_role)
 on conflict(note_id,user_id) do update set access=excluded.access
 where c.access='read' and excluded.access='write';
 select access into existing_role from public.note_collaborators where note_id=nid and user_id=who;
 return existing_role;
end $function$;
revoke execute on function public.ns_open_note(uuid,text) from public, anon;
grant execute on function public.ns_open_note(uuid,text) to authenticated;
