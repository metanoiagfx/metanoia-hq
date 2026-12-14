-- Applied once after hq_members and hq_tasks. Membership is provisioned separately.
create table public.hq_records (
 id uuid primary key default gen_random_uuid(),
 user_id uuid not null default auth.uid() references public.hq_members(user_id),
 kind text not null check(length(kind) between 1 and 60),
 title text not null check(length(trim(title)) between 1 and 160),
 status text not null default 'Draft', due date,
 notes text not null default '' check(length(notes)<=16000),
 fields jsonb not null default '{}' check(jsonb_typeof(fields)='object' and octet_length(fields::text)<50000),
 created_at timestamptz not null default now(), version uuid not null default gen_random_uuid()
);
create index hq_by_owner on public.hq_records(user_id,kind,due);
create unique index hq_reference on public.hq_records(user_id,kind,lower(trim(fields->>'Reference'))) where kind in ('Invoice','Quote') and coalesce(trim(fields->>'Reference'),'')<>'';
alter table public.hq_records enable row level security;
revoke all on public.hq_records from public,anon,authenticated;
grant select,insert,delete,update(title,status,due,notes,fields,version) on public.hq_records to authenticated;
create policy own_active on public.hq_records for all to authenticated
using (user_id=(select auth.uid()) and exists(select 1 from public.hq_members m where m.user_id=(select auth.uid()) and m.active))
with check (user_id=(select auth.uid()) and exists(select 1 from public.hq_members m where m.user_id=(select auth.uid()) and m.active));
