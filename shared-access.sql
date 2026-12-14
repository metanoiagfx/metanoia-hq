-- Already applied. Provide both lower-case addresses via private settings on a fresh instance only.
create table studio_private.hq_identities (
 account uuid primary key references auth.users(id) on delete cascade,
 expected_email text not null unique,
 workspace uuid not null references public.hq_members(user_id)
);
alter table studio_private.hq_identities enable row level security;
revoke all on studio_private.hq_identities from public, anon, authenticated;
insert into public.hq_members(user_id,active)
 select id,true from auth.users where lower(email)=current_setting('hq.personal_email') on conflict do nothing;
insert into studio_private.hq_identities(account,expected_email,workspace)
 select u.id,lower(u.email),w.id from auth.users u cross join auth.users w
 where lower(w.email)=current_setting('hq.business_email') and w.email_confirmed_at is not null
 and lower(u.email) in (current_setting('hq.personal_email'),current_setting('hq.business_email'));
do $$begin if (select count(*) from studio_private.hq_identities)<>2 then raise exception 'expected two identities';end if;end$$;
create function studio_private.hq_workspace() returns uuid language sql stable security definer set search_path='' as $$
 select i.workspace from studio_private.hq_identities i join auth.users u on u.id=i.account
 join public.hq_members m on m.user_id=i.account
 where auth.uid() is not null and auth.uid()=i.account and m.active and u.email_confirmed_at is not null
 and lower(u.email)=i.expected_email and u.deleted_at is null and not u.is_anonymous
 and (u.banned_until is null or u.banned_until<now())
 and not exists(select from public.studio_customers c where c.user_id=i.account and c.locked)
$$;
revoke all on function studio_private.hq_workspace() from public,anon;
grant execute on function studio_private.hq_workspace() to authenticated;
alter policy hq_member_self on public.hq_members using(user_id=(select auth.uid()) and active and (select studio_private.hq_workspace()) is not null);
alter table public.hq_tasks alter column user_id set default studio_private.hq_workspace();
alter table public.hq_records alter column user_id set default studio_private.hq_workspace();
alter policy own_active on public.hq_records using(user_id=(select studio_private.hq_workspace())) with check(user_id=(select studio_private.hq_workspace()));
alter policy hq_task_read on public.hq_tasks using(user_id=(select studio_private.hq_workspace()));
alter policy hq_task_delete on public.hq_tasks using(user_id=(select studio_private.hq_workspace()));
alter policy hq_task_insert on public.hq_tasks with check(user_id=(select studio_private.hq_workspace()));
alter policy hq_task_update on public.hq_tasks using(user_id=(select studio_private.hq_workspace())) with check(user_id=(select studio_private.hq_workspace()));
