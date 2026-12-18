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
create or replace function public.party_sync(p_room uuid,p_after bigint,p_event jsonb default null)
returns table(id bigint,data jsonb)
language plpgsql security definer set search_path = '' as $$
declare
 t text := p_event->>'type';
 k text := p_event->>'key';
 v text := p_event->>'value';
begin
 if p_room is null or p_after is null or p_after<0 then raise exception 'Invalid room or cursor'; end if;
 if p_event is not null then
  if (jsonb_typeof(p_event->'key')='string' and jsonb_typeof(p_event->'value')='string'
    and length(k)<=36 and octet_length(p_event::text)<65000 and (
    (t='add' and k ~ '^[0-9a-f-]{36}$' and (length(v) between 1 and 32 or v ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$'))
    or (t='title' and length(v) between 1 and 60)
    or (t='tier' and k ~ '^[0-5]$' and length(v) between 1 and 12)
    or (t='move' and v ~ '^(bank|[0-5])$')
    or t in ('reset','remove'))) is not true then raise exception 'Invalid edit'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_room::text,0));
  insert into rank_party.moves(room,data) values (p_room,jsonb_build_object('type',t,'key',k,'value',v));
 end if;
 return query select m.id,m.data from rank_party.moves m where m.room=p_room and m.id>p_after order by m.id limit 25;
end $$;
revoke all on function public.party_sync(uuid,bigint,jsonb) from public,authenticated;
grant execute on function public.party_sync(uuid,bigint,jsonb) to anon;
commit;