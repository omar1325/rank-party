begin;
create schema if not exists rank_party;
revoke all on schema rank_party from public,anon,authenticated;
create table if not exists rank_party.moves (
 id bigint generated always as identity primary key,
 room uuid not null,
 data jsonb not null
);
create index if not exists room_history on rank_party.moves(room,id);
alter table rank_party.moves enable row level security;
revoke all on rank_party.moves from public,anon,authenticated;

create table if not exists rank_party.access_keys (
 room uuid primary key, digest bytea not null, used bigint default 0,
 minute_at timestamptz, edits int default 0
);
create table if not exists rank_party.limits (
 bucket text primary key, period timestamptz not null, used bigint not null
);
alter table rank_party.access_keys enable row level security;
alter table rank_party.limits enable row level security;
revoke all on rank_party.access_keys,rank_party.limits from public,anon,authenticated;
create or replace function rank_party.consume(b text, period_start timestamptz, cost bigint, cap bigint)
returns void language plpgsql set search_path='' as $$
begin
 insert into rank_party.limits as l values (b,period_start,cost)
 on conflict(bucket) do update set period=greatest(l.period,excluded.period),
 used=case when l.period<excluded.period then cost else l.used+cost end
 where (l.period<excluded.period or l.used+cost<=cap);
 if not found or cost>cap then raise sqlstate 'PT429' using message='Rate limit reached'; end if;
end $$;
revoke all on function rank_party.consume(text,timestamptz,bigint,bigint) from public,anon,authenticated;
create or replace function public.party_sync(p_room uuid,p_after bigint,p_event jsonb default null)
returns table(id bigint,data jsonb)
language plpgsql security definer set search_path = '' as $$
declare
 t text := p_event->>'type';
 k text := p_event->>'key';
 v text := p_event->>'value';

 token text := p_event->>'token';
 stamp timestamptz := date_trunc('minute',clock_timestamp());
 src uuid;
 size_bytes bigint;
 result_row record;
 total bigint:=0;
begin
 if p_after is null or p_after<0 or octet_length(p_event::text)>65536 then raise exception 'Invalid request'; end if;
 if p_room is null and t='create' then
  if token is null or token !~ '^[a-f0-9]{64}$' or v is null or length(v)>60 then raise exception 'Invalid creation'; end if;
  perform rank_party.consume('create',stamp,1,20);
  perform rank_party.consume('rooms',date_trunc('day',stamp),1,400);
  src := (p_event->>'source')::uuid;
  p_room := ((case when src is not null then left(src::text,1) when p_event->>'demo'='yes' then '1' else '0' end)||substr(gen_random_uuid()::text,2))::uuid;
  select coalesce(sum(octet_length(m.data::text)+128),0)+256 into size_bytes from rank_party.moves m where m.room=src;
  if size_bytes>6000000 then raise exception 'Room too large'; end if;
  perform rank_party.consume('stored',date_trunc('day',stamp),size_bytes,12000000);
  perform rank_party.consume('lifetime', 'epoch',size_bytes,160000000);
  insert into rank_party.access_keys(room,digest,used) values(p_room,sha256(convert_to(token,'UTF8')),size_bytes);
  if src is not null then
   insert into rank_party.moves(room,data) select p_room,m.data from rank_party.moves m where m.room=src order by m.id;
  elsif v<>'' then
   insert into rank_party.moves(room,data) values(p_room,jsonb_build_object('type','title','key','','value',v));
  end if;
  return query select 0::bigint,jsonb_build_object('room',p_room);
  return;
 end if;
 if p_room is null then raise exception 'Missing room'; end if;
 if p_event is not null then
  if token is null or length(token)<>64 or not exists(select 1 from rank_party.access_keys a where a.room=p_room and a.digest=sha256(convert_to(token,'UTF8'))) then
   raise sqlstate 'PT403' using message='Editor link required';
  end if;
  if t='verify' then return; end if;
  if (jsonb_typeof(p_event->'key')='string' and jsonb_typeof(p_event->'value')='string'
    and length(k)<=36 and octet_length(p_event::text)<65000 and (
    (t='add' and k ~ '^[0-9a-f-]{36}$' and (length(v) between 1 and 32 or v ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'))
    or (t='title' and length(v) between 1 and 60)
    or (t='tier' and k ~ '^[0-5]$' and length(v) between 1 and 12)
    or (t='move' and v ~ '^(bank|[0-5])$')
    or t in ('reset','remove'))) is not true then raise exception 'Invalid edit'; end if;

  size_bytes:=octet_length(p_event::text)+128;
  update rank_party.access_keys a set used=a.used+size_bytes,
    edits=case when a.minute_at is null or a.minute_at<stamp then 1 else a.edits+1 end,
    minute_at=greatest(stamp,a.minute_at)
    where a.room=p_room and (a.minute_at is null or a.minute_at<stamp or a.edits<60) and a.used+size_bytes<5500000;
  if not found then raise sqlstate 'PT429' using message='Room limit reached'; end if;
  perform rank_party.consume('writes',stamp,1,300);
  perform rank_party.consume('stored',date_trunc('day',stamp),size_bytes,12000000);
  perform rank_party.consume('lifetime','epoch',size_bytes,160000000);
  insert into rank_party.moves(room,data) values(p_room,jsonb_build_object('type',t,'key',k,'value',v));
 end if;
 perform rank_party.consume('reads',stamp,1,3000);
 for result_row in select m.id,m.data from rank_party.moves m where m.room=p_room and m.id>p_after order by m.id limit 25 loop
  total:=total+octet_length(result_row.data::text)+64;
  id:=result_row.id;data:=result_row.data;return next;
 end loop;
 if total>0 then
  perform rank_party.consume('out',stamp,total,16000000);
  perform rank_party.consume('outday',date_trunc('day',stamp),total,125000000);
 end if;
end $$;
revoke all on function public.party_sync(uuid,bigint,jsonb) from public,authenticated;
grant execute on function public.party_sync(uuid,bigint,jsonb) to anon;
commit;