-- Apply once in a dedicated Supabase project. No public tables or anonymous reads.
begin;
create schema fv;
revoke all on schema fv from public, anon, authenticated;
create table fv.staff (
  id uuid primary key references auth.users(id) on delete cascade,
  badge text unique not null check (badge ~ '^[A-Z0-9_-]{2,24}$'),
  role text not null check (role in ('admin','qc','operator','viewer','disabled'))
);
create table fv.shifts (
  id bigint generated always as identity primary key,
  name text unique not null check (name ~ '^[A-Z0-9_-]{2,32}$'),
  opened timestamptz not null default clock_timestamp(), creator text not null,
  closed timestamptz, closer text
);
create table fv.cards (
  shift bigint references fv.shifts, code text not null, stage int not null default 0,
  status text not null default 'Processing', version int not null default 0,
  primary key(shift,code)
);
create table fv.history (
  shift bigint not null, code text not null, version integer not null,
  actor uuid not null, badge text not null, role text not null, action text not null,
  note text not null, stage int not null, status text not null,
  at timestamptz not null default clock_timestamp(),
  primary key(shift,code,version), foreign key(shift,code) references fv.cards
);
create table fv.access_log (
  at timestamptz not null default clock_timestamp(), actor uuid not null,
  target uuid not null, badge text not null, role text not null
);
alter table fv.staff enable row level security;
alter table fv.shifts enable row level security;
alter table fv.cards enable row level security;
alter table fv.history enable row level security;
alter table fv.access_log enable row level security;
revoke all on all tables in schema fv from public, anon, authenticated;
create function public.fv_shift(op text, args jsonb default '{}') returns jsonb
language plpgsql security definer set search_path='' as $$
declare
  me fv.staff; s fv.shifts; b fv.cards; target uuid; result jsonb;
  act text:=args->>'action'; reason text:=coalesce(args->>'note','');
  sid bigint:=(args->>'shift')::bigint; next_status text;
begin
  select * into me from fv.staff where id=auth.uid() for share;
  if me.id is null or me.role='disabled' then raise exception 'FV_DENIED'; end if;
  if op in ('grant','open','close') and me.role<>'admin' then raise exception 'FV_DENIED'; end if;
  if op='grant' then
    select id into target from auth.users where lower(email)=lower(trim(args->>'email')) and email_confirmed_at is not null;
    if target is null or target=me.id or (args->>'role') not in ('qc','operator','viewer','disabled')
      or exists(select from fv.staff where id=target and role='admin') then raise exception 'FV_ACCOUNT'; end if;
    insert into fv.staff values(target,upper(args->>'badge'),args->>'role')
      on conflict(id) do update set role=excluded.role where fv.staff.badge=excluded.badge and fv.staff.role<>'admin';
    if not found then raise exception 'FV_ACCOUNT'; end if;
    insert into fv.access_log(actor,target,badge,role) values(me.id,target,upper(args->>'badge'),args->>'role');
    return '{"ok":true}';
  elsif op='open' then
    insert into fv.shifts(name,creator) values(upper(trim(args->>'name')),me.badge) returning id into sid;
    insert into fv.cards(shift,code) select sid,'B'||lpad(n::text,3,'0') from generate_series(1,40) n;
    return jsonb_build_object('id',sid);
  elsif op='close' then
    update fv.shifts set closed=clock_timestamp(),closer=me.badge where id=sid and closed is null;
    if not found then raise exception 'FV_CLOSED'; end if;
    return '{"ok":true}';
  elsif op='move' then
    select * into s from fv.shifts where id=sid for share;
    if not found or s.closed is not null then raise exception 'FV_CLOSED'; end if;
    select * into b from fv.cards where shift=sid and code=args->>'code' for update;
    if not found or b.version is distinct from (args->>'version')::integer then raise exception 'FV_STALE'; end if;
    if me.role<>'admin' and me.role<>(case when act in ('Pass','Hold','Release','Fail again') then 'qc' else 'operator' end)
      then raise exception 'FV_DENIED'; end if;
    if (act in ('Hold','Fail again') and reason not in ('Hole','Stain','Other'))
      or (act='Rework' and reason not in ('Replaced','Repaired'))
      or (act not in ('Hold','Fail again','Rework') and reason<>'') then raise exception 'FV_NOTE'; end if;
    next_status:=case
      when b.status='Waiting' and act='Receive' then 'Processing'
      when b.status='Processing' and b.stage in (0,4) and act='Pass' then 'Ready'
      when b.status='Processing' and b.stage in (0,4) and act='Hold' then 'Quality hold'
      when b.status='Quality hold' and act='Rework' then 'Recheck'
      when b.status='Recheck' and act='Release' then 'Ready'
      when b.status='Recheck' and act='Fail again' then 'Quality hold'
      when b.status='Processing' and b.stage in (1,2,3,5) and act='Finish' then
        case when b.stage=5 then 'Completed' else 'Ready' end
      when b.status='Ready' and act='Send' and b.stage<5 then 'Waiting'
    end;
    if next_status is null then raise exception 'FV_INVALID'; end if;
    update fv.cards set status=next_status,version=version+1,stage=stage+(act='Send')::int
      where shift=sid and code=b.code returning * into b;
    insert into fv.history(shift,code,version,actor,badge,role,action,note,stage,status)
      values(sid,b.code,b.version,me.id,me.badge,me.role,act,reason,b.stage,b.status);
    return to_jsonb(b);
  elsif op='read' then
    if sid is null then select max(id) into sid from fv.shifts; end if;
    select jsonb_build_object('role',me.role,'badge',me.badge,'shift',sid,
      'shifts',coalesce((select jsonb_agg(to_jsonb(x) order by x.id desc) from fv.shifts x),'[]'),
      'cards',coalesce((select jsonb_agg(to_jsonb(c) order by c.code) from fv.cards c where c.shift=sid),'[]'),
      'history',coalesce((select jsonb_agg(to_jsonb(h)-'actor' order by h.version desc) from fv.history h
        where h.shift=sid and h.code=args->>'code'),'[]')) into result;
    return result;
  end if;
  raise exception 'FV_INVALID';
end $$;
revoke all on function public.fv_shift(text,jsonb) from public,anon;
grant execute on function public.fv_shift(text,jsonb) to authenticated;
commit;
