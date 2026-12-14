begin;
do $$ begin
perform set_config('request.jwt.claim.sub',(select account::text from studio_private.hq_identities where account=workspace),true);
set local role authenticated;
insert into public.hq_records(kind,title) values('Project','HQ rollback test');
insert into public.hq_tasks(department,title) values ('Creative','HQ rollback test');
update public.hq_records set title='HQ edited' where title='HQ rollback test';
if not found then raise exception 'edit failed'; end if;
perform 1 from public.studio_requests limit 1;
perform 1 from public.studio_guest_briefs limit 1;
perform set_config('request.jwt.claim.sub',gen_random_uuid()::text,true);
if exists(select from public.hq_records) or exists(select from public.hq_tasks) or exists(select from public.hq_members) then raise exception 'leak'; end if;
begin insert into public.hq_records(kind,title) values ('Client','deny');raise exception 'unexpected access';exception when insufficient_privilege then null;end;
begin insert into public.hq_members(user_id,active) values(auth.uid(),true); raise exception 'unexpected promotion';exception when insufficient_privilege then null;end;
if has_table_privilege('anon','public.hq_records','select') then raise exception 'anon';end if;
end $$;
select 'pass' as result;
rollback;
