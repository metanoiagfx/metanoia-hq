begin;
do $$
declare
 customer uuid:=gen_random_uuid(); visitor uuid:=gen_random_uuid(); request_id uuid:=gen_random_uuid();
 material uuid:=gen_random_uuid(); rejected uuid:=gen_random_uuid(); guest uuid:=gen_random_uuid(); workspace_id uuid; version_id uuid; result jsonb;
begin
 select workspace into strict workspace_id from studio_private.hq_identities where account=workspace;
 insert into auth.users(id,email) values(customer,customer::text||'@example.invalid'),(visitor,visitor::text||'@example.invalid');
 insert into public.studio_customers(user_id,display_name) values(customer,'Sample client'),(visitor,'Sample visitor') on conflict do nothing;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 insert into public.studio_requests(id,kind,details) values(request_id,'vision-request','{"service":"Brand design","name":"Sample client"}');
 if exists(select from public.hq_records where fields->>'Request'=request_id::text) then raise exception 'customer saw HQ';end if;
 reset role;
 perform set_config('request.jwt.claim.sub',workspace_id::text,true);
 set local role authenticated;
 update public.hq_records set status='Approved',fields=fields||'{"Amount":"100","VAT":"21"}'::jsonb where fields->>'Request'=request_id::text and kind='Quote' and status='Draft';
 if not found then raise exception 'draft missing';end if;
 update public.studio_requests set quote_cents=12100,status='quoted' where id=request_id;
 if not found then raise exception 'publish failed';end if;
 perform set_config('request.jwt.claim.sub',visitor::text,true);
 begin
 perform public.studio_customer_offer(request_id);raise exception 'wrong customer read' using errcode='XX999';
 exception when raise_exception then null;end;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 result:=public.studio_customer_offer(request_id);
 if (result->>'amount')::integer<>12100 then raise exception 'wrong total';end if;
 version_id:=(result->>'version')::uuid;
 result:=public.studio_customer_offer(request_id,'accept',version_id);
 if result->>'status'<>'accepted' then raise exception 'acceptance failed';end if;
 begin
 perform public.studio_customer_offer(request_id,'accept',version_id);raise exception 'duplicate acceptance' using errcode='XX999';
 exception when raise_exception then null;end;
 perform set_config('request.jwt.claim.sub',workspace_id::text,true);
 update public.studio_requests set status='in_progress' where id=request_id;
 perform public.studio_set_journey(request_id,'shipping',2,'Example');
 update public.studio_requests set status='completed' where id=request_id;
 if (select count(*) from public.hq_records where fields->>'Request'=request_id::text and (kind,status) in
 (('Quote','Accepted'),('Invoice','Draft'),('Project','Delivered'),('Review follow-up','To do')))<>4 then raise exception 'incomplete order';end if;
 reset role;
 set local role anon;
 insert into public.studio_guest_briefs(id,details) values(guest,'{"email":"sample@example.invalid","service":"Celebrations"}');
 reset role;
 perform set_config('request.jwt.claim.sub',workspace_id::text,true);
 set local role authenticated;
 update public.hq_records set status='Approved',fields=fields||'{"Amount":"10","VAT":"0"}'::jsonb where fields->>'Request'=guest::text;
 update public.studio_guest_briefs set status='quoted' where id=guest;
 update public.studio_guest_briefs set status='accepted' where id=guest;
 if not exists(select from public.hq_records where fields->>'Request'=guest::text and kind='Project') then raise exception 'guest flow failed';end if;
 insert into public.hq_records(id,kind,title,fields) values(material,'Stock','Test stock','{"Quantity":"10","Minimum":"3"}');
 update public.hq_records set fields=fields||jsonb_build_object('Material',material,'Units','8') where kind='Project' and fields->>'Request'=guest::text;
 begin
  update public.hq_records set fields=fields||jsonb_build_object('Material',material,'Units','4') where kind='Project' and fields->>'Request'=request_id::text;
  raise exception 'overbooked stock' using errcode='XX999';
 exception when raise_exception then null;end;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 insert into public.studio_requests(id,kind,details) values(rejected,'vision-request','{}');
 perform set_config('request.jwt.claim.sub',workspace_id::text,true);
 update public.hq_records set status='Approved',fields=fields||'{"Amount":"10","VAT":"21"}'::jsonb where fields->>'Request'=rejected::text;
 update public.studio_requests set quote_cents=1210,status='quoted' where id=rejected;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 result:=public.studio_customer_offer(rejected);
 result:=public.studio_customer_offer(rejected,'decline',(result->>'version')::uuid);
 if result->>'status'<>'cancelled' then raise exception 'decline failed'; end if;
end $$;
select 'pass' as result;
rollback;
