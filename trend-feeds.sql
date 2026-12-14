create table public.hq_trend_feeds(
 source text primary key,
 channel text unique not null,
 request_id bigint,
 fetched_at timestamptz,
 feed text check(octet_length(feed)<300000 and position('<entry>' in feed)>0)
);
alter table public.hq_trend_feeds enable row level security;
revoke all on public.hq_trend_feeds from public,anon,authenticated;
grant select(source,feed,fetched_at) on public.hq_trend_feeds to authenticated;
create policy read_feeds on public.hq_trend_feeds for select to authenticated using((select studio_private.hq_workspace()) is not null);
insert into public.hq_trend_feeds(source,channel) values ('The Futur','UC-b3c7kxa5vU-bnmaROgvog'),('Chris Do','UCWqGiF72rubTwZLNoKT9Y1A');
select cron.schedule('hq-video-fetch','15 5 * * *',$job$
update public.hq_trend_feeds set request_id=net.http_get(url:='https://www.youtube.com/feeds/videos.xml?channel_id='||channel,timeout_milliseconds:=15000)
$job$);
select cron.schedule('hq-video-save','18 5 * * *',$job$
update public.hq_trend_feeds f set feed=r.content,fetched_at=r.created,request_id=null
from net._http_response r where r.id=f.request_id and r.status_code=200 and position('<entry>' in r.content)>0 and position(f.channel in r.content)>0 and octet_length(r.content)<300000
$job$);
