insert into public.ns_media_links(note_id,bucket,path)
select n.id,o.bucket_id,o.name from storage.objects o join public.notes n on n.user_id::text=o.owner_id
and position('/'||split_part(o.name,'/',1)||'/canvas/'||split_part(split_part(o.name,'/',3),'-',1)||'-' in n.canvas_data::text)>0
where o.bucket_id='notestuff' and split_part(o.name,'/',2)='canvas' and split_part(o.name,'/',3) ~ '^[0-9]{13}-' on conflict do nothing;
do $$begin
 if exists(select from storage.objects o where o.bucket_id='notestuff' and not exists(select from public.ns_media_links l where l.bucket=o.bucket_id and l.path=o.name))
 then raise exception 'Unmapped legacy objects';end if;
end$$;
drop policy "public read" on storage.objects;
drop policy "upload own" on storage.objects;
update storage.buckets set public=false where id='notestuff';