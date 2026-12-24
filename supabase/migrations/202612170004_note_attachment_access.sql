insert into storage.buckets(id,name,public) values('note-media','note-media',false);
create table public.ns_media_links(
 note_id uuid references public.notes(id) on delete cascade,
 bucket text not null, path text not null,
 primary key(bucket,path,note_id)
);
alter table public.ns_media_links enable row level security;
revoke all on public.ns_media_links from public,anon,authenticated;
create function public.ns_media_read(b text,p text) returns boolean
language plpgsql stable security definer set search_path='' as $$
declare parts text[]:=string_to_array(p,'/');
begin
 if auth.uid() is null or b not in ('note-media','notestuff') then return false; end if;
 if b='note-media' and parts[2] in ('chat','canvas') and array_length(parts,1)=4
   and parts[3] ~ '^[a-f0-9-]{36}$' and public.is_note_member(parts[3]::uuid) then return true; end if;
 if parts[1]=auth.uid()::text and (b='notestuff' or parts[2]='draft') then return true; end if;
 return exists(select 1 from public.ns_media_links l where l.bucket=b and l.path=p and public.is_note_member(l.note_id));
exception when invalid_text_representation then return false;
end $$;
revoke all on function public.ns_media_read(text,text) from public,anon;
grant execute on function public.ns_media_read(text,text) to authenticated;
create policy "note media member" on storage.objects for select to authenticated using
 (bucket_id in ('note-media','notestuff') and public.ns_media_read(bucket_id,name));
create policy "note media add" on storage.objects for insert to authenticated with check (
 bucket_id='note-media' and split_part(name,'/',1)=auth.uid()::text and
 case when name ~ '^[a-f0-9-]{36}/draft/[a-f0-9-]{36}$' then true
 when name ~ '^[a-f0-9-]{36}/canvas/[a-f0-9-]{36}/[a-f0-9-]{36}$' then public.can_write_note(split_part(name,'/',3)::uuid)
 when name ~ '^[a-f0-9-]{36}/chat/[a-f0-9-]{36}/[a-f0-9-]{36}$' then public.is_note_member(split_part(name,'/',3)::uuid)
 else false end);
-- Save as new and first save inherit only attachments the inserting account may read.
create function public.ns_link_saved_media() returns trigger language plpgsql security definer set search_path='' as $$
declare src text; b text; p text;
begin
 if jsonb_typeof(new.canvas_data::jsonb) is distinct from 'array' then return new; end if;
 for src in select item->>'src' from jsonb_array_elements(new.canvas_data::jsonb) item where item->>'type'='image' loop
   if starts_with(src,'ns-file:') then b:='note-media';p:=substr(src,9);
   elsif starts_with(src,'ns-legacy:') then b:='notestuff';p:=substr(src,11);
   else continue;end if;
   if not coalesce(public.ns_media_read(b,p),false) or not exists(select from storage.objects where bucket_id=b and name=p)
   then raise exception 'Attachment unavailable for copy';end if;
   insert into public.ns_media_links values(new.id,b,p) on conflict do nothing;
 end loop;
 return new;
end $$;
revoke all on function public.ns_link_saved_media() from public,anon,authenticated;
create trigger ns_link_saved_media after insert on public.notes for each row execute function public.ns_link_saved_media();