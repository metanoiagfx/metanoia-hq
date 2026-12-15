-- A request owns one quote, production project, invoice draft and review follow-up.
create unique index hq_order_document on public.hq_records(user_id,kind,(fields->>'Request'))
where kind in ('Quote','Project','Invoice','Review follow-up') and coalesce(fields->>'Request','')<>'';

create function studio_private.hq_order_sync() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  workspace_id uuid;
  quote public.hq_records;
  request_key text := new.id::text;
  request_fields jsonb;
  project_date date;
  display_title text := left(coalesce(nullif(trim(new.details->>'product'),''),nullif(trim(new.details->>'service'),''),'Custom design'),160);
begin
  if tg_table_name='studio_requests' then
    if new.kind<>'vision-request' then return new; end if;
    project_date := new.deadline;
  end if;
  select workspace into strict workspace_id from studio_private.hq_identities where account=workspace;
  request_fields := jsonb_build_object('Request',request_key,'Client',left(coalesce(new.details->>'name',new.details->>'email',''),160),
    'Email',left(coalesce(new.details->>'email',''),254));
  if tg_op='INSERT' then
    insert into public.hq_records(user_id,kind,title,status,fields)
    values(workspace_id,'Quote',display_title,'Draft',request_fields||jsonb_build_object('Reference','Q-'||request_key,'Amount','','VAT',''))
    on conflict do nothing;
    return new;
  end if;
  if old.status=new.status then return new; end if;
  select * into quote from public.hq_records where user_id=workspace_id and kind='Quote' and fields->>'Request'=request_key for update;
  if new.status='quoted' then
    if old.status<>'received' or quote.status is distinct from 'Approved' or
      coalesce(quote.fields->>'Amount','') !~ '^[0-9]{1,8}([.][0-9]{1,2})?$' or
      coalesce(quote.fields->>'VAT','') !~ '^[0-9]{1,3}([.][0-9]{1,2})?$' or (quote.fields->>'VAT')::numeric>100 then
      raise exception 'An approved quote with an amount and VAT rate is required'; end if;
    if tg_table_name='studio_requests' then
      if new.quote_cents is distinct from round((quote.fields->>'Amount')::numeric * (100+(quote.fields->>'VAT')::numeric)) then
        raise exception 'Quote total changed'; end if;
    end if;
    update public.hq_records set status='Sent',version=gen_random_uuid() where id=quote.id;
  elsif new.status='accepted' then
    if old.status<>'quoted' or quote.status is distinct from 'Sent' then raise exception 'Confirm a published quote first';end if;
    update public.hq_records set status='Accepted',version=gen_random_uuid() where id=quote.id;
    insert into public.hq_records(user_id,kind,title,status,due,fields,notes)
    values(workspace_id,'Project',quote.title,'Brief',project_date,request_fields,''),
      (workspace_id,'Invoice',quote.title,'Draft',null,quote.fields||jsonb_build_object('Reference','I-'||request_key),quote.notes)
    on conflict do nothing;
  elsif new.status in ('in_progress','completed') then
    if old.status not in ('accepted','in_progress') then raise exception 'An accepted order is required';end if;
    update public.hq_records set status=case new.status when 'completed' then 'Delivered' else 'Production' end,
      due=coalesce(project_date,due),version=gen_random_uuid()
    where user_id=workspace_id and kind='Project' and fields->>'Request'=request_key;
    if new.status='completed' then
      insert into public.hq_records(user_id,kind,title,status,due,fields)
      values(workspace_id,'Review follow-up',quote.title,'To do',current_date,request_fields) on conflict do nothing;
    end if;
  elsif new.status='cancelled' then
    if old.status not in ('received','quoted') then raise exception 'Only an open brief or quote can be cancelled here';end if;
    update public.hq_records set status='Declined',version=gen_random_uuid() where id=quote.id;
  else
    raise exception 'Unsupported request transition';
  end if;
  return new;
end $$;
revoke all on function studio_private.hq_order_sync() from public,anon,authenticated;
create trigger hq_request_sync after insert or update of status on public.studio_requests for each row execute function studio_private.hq_order_sync();
create trigger hq_guest_sync after insert or update of status on public.studio_guest_briefs for each row execute function studio_private.hq_order_sync();

-- Return only the signed-in customer's published offer. A decision is bound to the displayed version.
create function studio_private.customer_offer(request_id uuid,decision text,seen_version uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare brief public.studio_requests; quote public.hq_records;
begin
  if auth.uid() is null or not studio_private.account_enabled() then raise insufficient_privilege;end if;
  select * into brief from public.studio_requests where id=request_id and user_id=auth.uid() and kind='vision-request' for update;
  if not found or brief.status not in ('quoted','accepted','in_progress','completed','cancelled') then raise exception 'Offer unavailable';end if;
  select * into strict quote from public.hq_records where kind='Quote' and fields->>'Request'=request_id::text
    and user_id=(select workspace from studio_private.hq_identities where account=workspace);
  if decision is not null then
    if decision not in ('accept','decline') or brief.status<>'quoted' or quote.status<>'Sent' or seen_version is distinct from quote.version then raise exception 'Refresh the offer first';end if;
    update public.studio_requests set status=case decision when 'accept' then 'accepted' else 'cancelled' end where id=request_id returning * into brief;
  end if;
  return jsonb_build_object('title',quote.title,'reference',quote.fields->>'Reference','notes',quote.notes,'amount',brief.quote_cents,
    'vat',quote.fields->>'VAT','version',quote.version,'status',brief.status,'deadline',brief.deadline);
end $$;
revoke all on function studio_private.customer_offer(uuid,text,uuid) from public,anon;
grant execute on function studio_private.customer_offer(uuid,text,uuid) to authenticated;
create function public.studio_customer_offer(request_id uuid,decision text default null,seen_version uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select studio_private.customer_offer(request_id,decision,seen_version)
$$;
revoke all on function public.studio_customer_offer(uuid,text,uuid) from public,anon;
grant execute on function public.studio_customer_offer(uuid,text,uuid) to authenticated;

-- Published offers keep the exact terms seen by the customer. Workflow triggers control their status.
create function studio_private.protect_published_offer() returns trigger
language plpgsql set search_path='' as $$
begin
  if old.kind='Quote' and coalesce(old.fields->>'Request','')<>'' then
    if tg_op='DELETE' then raise exception 'Linked quotes remain part of the order history';end if;
    if new.fields->>'Request' is distinct from old.fields->>'Request' then raise exception 'Request reference is fixed';end if;
    if pg_trigger_depth()=1 and (old.status in ('Sent','Accepted','Declined') or new.status not in ('Draft','Approved')) then
      raise exception 'Change the linked request status instead';end if;
  end if;
  if tg_op='DELETE' then return old;end if;
  return new;
end $$;
revoke all on function studio_private.protect_published_offer() from public,anon,authenticated;
create trigger hq_offer_history before update or delete on public.hq_records for each row execute function studio_private.protect_published_offer();

-- Serialize reservations per material so simultaneous editors cannot promise the same units.
create function studio_private.hq_stock_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
declare material uuid; stock public.hq_records; reserved numeric; quantity numeric; required_units numeric;
begin
  if tg_op='DELETE' then
    if old.kind='Stock' and exists(select from public.hq_records where kind='Project' and user_id=old.user_id and fields->>'Material'=old.id::text) then
      raise exception 'Archive stock linked to a project';end if;
    return old;
  end if;
  if new.kind='Stock' then
    if coalesce(new.fields->>'Quantity','') !~ '^[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'Invalid stock quantity';end if;
    material:=new.id; quantity:=(new.fields->>'Quantity')::numeric;
  elsif new.kind='Project' and nullif(new.fields->>'Material','') is not null then
    material:=(new.fields->>'Material')::uuid;
    select * into stock from public.hq_records where id=material and user_id=new.user_id and kind='Stock' for no key update;
    if not found or coalesce(new.fields->>'Units','') !~ '^[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'Invalid material reservation';end if;
    required_units:=(new.fields->>'Units')::numeric;
    if required_units<=0 then raise exception 'Enter positive units';end if;
    quantity:=(stock.fields->>'Quantity')::numeric;
  else
    return new;
  end if;
  select coalesce(sum((fields->>'Units')::numeric),0) into reserved from public.hq_records
  where user_id=new.user_id and kind='Project' and fields->>'Material'=material::text and id<>new.id;
  if reserved+coalesce(required_units,0)>quantity then raise exception 'Insufficient stock';end if;
  return new;
end $$;
revoke all on function studio_private.hq_stock_guard() from public,anon,authenticated;
create trigger hq_stock_guard before insert or update or delete on public.hq_records for each row execute function studio_private.hq_stock_guard();
