begin;
create unlogged table if not exists rank_party.online (
 room uuid not null, sid uuid not null, alias text not null, editor boolean not null,
 seen timestamptz not null, activity timestamptz, primary key(room,sid)
);
create index if not exists online_seen on rank_party.online(seen);
alter table rank_party.online enable row level security;
revoke all on rank_party.online from public,anon,authenticated;
create or replace function public.party_online(p_room uuid,p_session uuid,p_name text,p_key text,p_edit boolean,p_leave boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 now_at timestamptz := clock_timestamp();
 permitted boolean;
 roster jsonb;
begin
 if p_room is null or p_session is null or p_name is null or length(trim(p_name)) not between 1 and 20
 or p_name ~ '[[:cntrl:]]' or length(p_key)>64 then raise exception 'Invalid presence'; end if;
 perform rank_party.consume('presence',date_trunc('minute',now_at),1,1500);
 delete from rank_party.online where seen<now_at-interval '30 seconds';
 if p_leave then
  delete from rank_party.online where room=p_room and sid=p_session;
  return '[]'::jsonb;
 end if;
 permitted:=exists(select 1 from rank_party.access_keys a where a.room=p_room and a.digest=sha256(convert_to(p_key,'UTF8')));
 if (select count(*) from rank_party.online where room=p_room and sid<>p_session)>=50 then
  raise sqlstate 'PT429' using message='Roster full';
 end if;
 insert into rank_party.online as o values(p_room,p_session,trim(p_name),permitted,now_at,case when permitted and p_edit then now_at end)
 on conflict(room,sid) do update set alias=excluded.alias,editor=excluded.editor,seen=excluded.seen,
 activity=case when permitted then coalesce(excluded.activity,o.activity) end;
 select jsonb_agg(jsonb_build_object('name',alias,'self',sid=p_session,'editor',editor,
 'editing',coalesce(activity>now_at-interval '9 seconds',false)) order by (sid=p_session) desc,alias,sid)
 into roster from rank_party.online where room=p_room;
 return roster;
end $$;
revoke all on function public.party_online(uuid,uuid,text,text,boolean,boolean) from public,authenticated;
grant execute on function public.party_online(uuid,uuid,text,text,boolean,boolean) to anon;
commit;
