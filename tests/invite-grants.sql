begin;
do $test$
declare a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid();
 n uuid:=gen_random_uuid(); n2 uuid:=gen_random_uuid(); r text; w text; mail text; bad boolean;
begin
 insert into auth.users(id,email,email_confirmed_at,raw_user_meta_data)
 select x,x::text||'@example.invalid',now(),jsonb_build_object('username','test'||substr(replace(x::text,'-',''),1,16)) from unnest(array[a,b,c]) x;
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 insert into public.notes(id,user_id,title) values(n,a,'QA'),(n2,a,'QA2');
 r:=public.ns_issue_link(n,'read');
 w:=public.ns_issue_link(n,'write');
 mail:=public.ns_issue_link(n2,'write',c::text||'@example.invalid');
 assert public.ns_dispatch_invite(n2,mail)->>'permission'='write';
 bad:=false;begin perform public.ns_dispatch_invite(n2,mail);exception when raise_exception then bad:=true;end;assert bad;
 perform set_config('request.jwt.claim.sub',b::text,true);
 bad:=false;begin insert into public.note_collaborators(note_id,user_id,access) values(n,b,'write');exception when insufficient_privilege then bad:=true;end;assert bad,'direct enrollment';
 bad:=false;begin perform public.ns_open_note(n,null);exception when raise_exception then bad:=true;end;assert bad,'missing token';
 bad:=false;begin perform public.ns_open_note(n2,r);exception when raise_exception then bad:=true;end;assert bad,'wrong note';
 bad:=false;begin perform public.ns_open_note(n2,mail);exception when raise_exception then bad:=true;end;assert bad,'wrong user';
 assert public.ns_open_note(n,r)='read';
 assert public.ns_open_note(n,w)='read';
 update public.notes set title='blocked' where id=n;assert not found;
 bad:=false;begin perform public.ns_issue_link(n,'write');exception when raise_exception then bad:=true;end;assert bad,'owner only';
 perform set_config('request.jwt.claim.sub',c::text,true);
 assert public.ns_open_note(n2,mail)='write';
 update public.notes set title='allowed' where id=n2;assert found;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.ns_disable_links(n);
 perform set_config('request.jwt.claim.sub',c::text,true);
 bad:=false;begin perform public.ns_open_note(n,w);exception when raise_exception then bad:=true;end;assert bad,'disabled link';
 perform set_config('request.jwt.claim.sub',b::text,true);
 assert public.ns_open_note(n)='read';
 reset role;
end $test$;
select 'passed' as checks,current_setting('plpgsql.check_asserts') as assertions;
rollback;