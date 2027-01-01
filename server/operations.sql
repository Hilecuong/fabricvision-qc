-- Apply once after shifts.sql. No imports, sample rows or automatic grants.
begin;
create schema fv2;
revoke all on schema fv2 from public,anon,authenticated;
create table fv2.shifts (
 id uuid primary key default gen_random_uuid(),
 name text unique not null check(name ~ '^[A-Z0-9_-]{1,40}$'),
 source text not null default 'unknown' check(source in ('demo','unknown','operator-entered')),
 closed timestamptz
);
create table fv2.assignments (
 shift uuid references fv2.shifts, person uuid references auth.users on delete cascade,
 station int not null check(station between -1 and 5), -- -1 shift observer only
 assigned_role text not null check(assigned_role in ('admin','viewer','operator','qc')),
 check(station=-1 or assigned_role='admin' or
       (station in (0,4) and assigned_role='qc') or
       (station in (1,2,3,5) and assigned_role='operator')),
 primary key(shift,person)
);
create table fv2.cards (
 id uuid primary key default gen_random_uuid(),
 shift uuid not null references fv2.shifts,
 lot text not null check(lot ~ '^[A-Z0-9_-]{1,40}$'),
 code text not null check(code ~ '^[A-Z0-9_-]{1,40}$'),
 station int not null default 0 check(station between 0 and 5),
 state text not null default 'active' check(state in ('active','held','recheck','done')),
 version int not null default 0,
 changed timestamptz not null default clock_timestamp(),
 unique(shift,code)
);
create table fv2.events (
 card uuid references fv2.cards, version int, station int not null,
 action text not null, reason text, actor uuid not null, badge text not null,
 at_time timestamptz not null, primary key(card,version)
);
alter table fv2.shifts enable row level security;
alter table fv2.assignments enable row level security;
alter table fv2.cards enable row level security;
alter table fv2.events enable row level security;
revoke all on all tables in schema fv2 from public,anon,authenticated;

-- Realtime only carries invalidations. Never publish cards or identities.
create table public.fv2_signal(shift uuid primary key references fv2.shifts, tick bigint not null);
alter table public.fv2_signal enable row level security;
revoke all on public.fv2_signal from public,anon,authenticated;
grant select on public.fv2_signal to authenticated;
create function fv2.visible(s uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from fv2.assignments a join fv.staff f on f.id=a.person
 where a.person=auth.uid() and a.shift=s and f.role=a.assigned_role)
$$;
revoke all on function fv2.visible(uuid) from public,anon;
grant execute on function fv2.visible(uuid) to authenticated;
create policy assigned on public.fv2_signal for select to authenticated using (fv2.visible(shift));
do $$ begin
 if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables) then
  alter publication supabase_realtime add table public.fv2_signal;
 end if;
end $$;

create function public.fv_operations(op text,args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 me fv.staff; s fv2.shifts; b fv2.cards; st int; previous int;
 act text:=args->>'action'; why text:=args->>'reason'; stamp timestamptz;
begin
 select * into me from fv.staff where id=auth.uid() for share;
 if not found or me.role='disabled' then raise exception 'DENIED'; end if;
 if op='list' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'name',x.name,'source',x.source,
    'station',a.station,'closed',x.closed) order by x.name),'[]')
   from fv2.assignments a join fv2.shifts x on x.id=a.shift where a.person=me.id and a.assigned_role=me.role);
 end if;
 select station into st from fv2.assignments where shift=(args->>'shift')::uuid
  and person=me.id and assigned_role=me.role for share;
 if not found then raise exception 'DENIED'; end if;
 select * into strict s from fv2.shifts where id=(args->>'shift')::uuid for share;
 if op='read' then
  return jsonb_build_object('shift',s.id,'source',s.source,'name',s.name,'station',st,'closed',s.closed,
   'now',clock_timestamp(),'role',me.role,'cards',(
    select coalesce(jsonb_agg(to_jsonb(c)||jsonb_build_object('events',(
     select coalesce(jsonb_agg(to_jsonb(e)-'actor'-'card' order by e.version),'[]')
     from fv2.events e where e.card=c.id)) order by c.code),'[]')
    from fv2.cards c where c.shift=s.id and (st=-1 or c.station=st)));
 end if;
 if op is distinct from 'move' or st=-1 or s.closed is not null
   or (me.role<>'admin' and me.role<>case when st in (0,4) then 'qc' else 'operator' end)
   then raise exception 'DENIED'; end if;
 select * into b from fv2.cards where shift=s.id and id=(args->>'card')::uuid for update;
 if not found or b.station<>st or st is distinct from (args->>'station')::int then raise exception 'DENIED'; end if;
 if b.version is distinct from (args->>'version')::int then raise exception 'STALE'; end if;
 previous:=b.station;
 if st in (0,4) and b.state in ('active','recheck') and act='hold'
    and why in ('Hole','Stain','Seam','Other') then b.state:='held';
 elsif why is not null then raise exception 'INVALID';
 elsif st in (0,4) and b.state='held' and act='recheck' then b.state:='recheck';
 elsif (st in (0,4) and ((b.state='active' and act='pass') or (b.state='recheck' and act='release')))
    or (st in (1,2,3,5) and b.state='active' and act='finish') then
  if st=5 then b.state:='done'; else b.station:=st+1; b.state:='active'; end if;
 else raise exception 'INVALID'; end if;
 stamp:=clock_timestamp();
 update fv2.cards set state=b.state,station=b.station,version=b.version+1,changed=stamp where id=b.id;
 insert into fv2.events values(b.id,b.version+1,previous,act,why,me.id,me.badge,stamp);
 insert into public.fv2_signal values(s.id,1) on conflict(shift) do update set tick=fv2_signal.tick+1;
 return jsonb_build_object('version',b.version+1);
end $$;
revoke all on function public.fv_operations(text,jsonb) from public,anon;
grant execute on function public.fv_operations(text,jsonb) to authenticated;
commit;
