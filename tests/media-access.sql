begin;
do $t$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); n uuid:=gen_random_uuid(); cp uuid:=gen_random_uuid(); p text:=a||'/canvas/'||n||'/'||gen_random_uuid(); d text:=a||'/draft/'||gen_random_uuid(); r text; bad boolean:=false;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
 select x,x::text||'@example.invalid',now(),jsonb_build_object('username','test'||substr(replace(x::text,'-',''),1,16)) from unnest(array[a,b,c]) x;
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 insert into storage.objects(bucket_id,name) values('note-media',d);
 insert into public.notes(id,user_id,title,canvas_data) values(n,a,'QA',jsonb_build_array(jsonb_build_object('type','image','src','ns-file:'||d)));
 insert into storage.objects(bucket_id,name) values('note-media',p);
 assert (select count(*) from storage.objects where name in(p,d))=2;
 r:=public.ns_issue_link(n,'read');
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert not exists(select from storage.objects where name in(p,d));
 assert public.ns_open_note(n,r)='read';
 assert (select count(*) from storage.objects where name in(p,d))=2;
 begin insert into storage.objects(bucket_id,name) values('note-media',b||'/canvas/'||n||'/'||gen_random_uuid());exception when insufficient_privilege then bad:=true;end;assert bad;
 insert into storage.objects(bucket_id,name) values('note-media',b||'/chat/'||n||'/'||gen_random_uuid());
 insert into public.notes(id,user_id,title,canvas_data) values(cp,b,'copy',jsonb_build_array(jsonb_build_object('type','image','src','ns-file:'||p)));
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert not exists(select from storage.objects where name in(p,d));
 bad:=false;begin insert into public.notes(user_id,title,canvas_data) values(c,'invalid',jsonb_build_array(jsonb_build_object('type','image','src','ns-file:'||p)));exception when raise_exception then bad:=true;end;assert bad;
 perform set_config('request.jwt.claim.sub',a::text,true);
 r:=public.ns_issue_link(n,'write');
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert public.ns_open_note(n,r)='write';
 insert into storage.objects(bucket_id,name) values('note-media',c||'/canvas/'||n||'/'||gen_random_uuid());
 reset role;
 delete from public.note_collaborators where note_id=n;
 set local role authenticated;
 assert not exists(select from storage.objects where name in(p,d));
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert exists(select from storage.objects where name=p);
 assert not exists(select from storage.objects where name=d);
 reset role;
end $t$;
select 'passed' as media,current_setting('plpgsql.check_asserts') as assertions;
rollback;