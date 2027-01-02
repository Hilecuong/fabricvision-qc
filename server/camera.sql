-- Run after shifts.sql. Existing manual decisions and permissions stay intact.
begin;
alter table fv.history add column if not exists ai jsonb;

create or replace function public.fv_camera_move(args jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  e jsonb := args->'ai';
  saved jsonb;
begin
  if (args->>'action') not in ('Pass','Hold') or not coalesce((
    jsonb_typeof(e)='object' and e ?& array['engine','count','threshold','at']
    and e - array['engine','count','threshold','at'] = '{}'::jsonb
    and jsonb_typeof(e->'at')='number' and (e->>'at') ~ '^[0-9]{13}$'
    and jsonb_typeof(e->'count')='number' and (e->>'count') ~ '^[0-9]{1,3}$'
    and (e->>'count')::int between 0 and 512
    and ((e->>'engine' in ('V80','V46') and e->'threshold'='null'::jsonb)
      or (e->>'engine'='YOLO' and jsonb_typeof(e->'threshold')='number'
          and (e->>'threshold')::numeric between 0.05 and 0.95))
  ),false) then raise exception 'FV_AI_INVALID'; end if;

  -- Delegate authentication, shift lock, role and version checks to the same QC path.
  saved := public.fv_shift('move',args-'ai');
  update fv.history set ai=e
    where shift=(saved->>'shift')::bigint and code=saved->>'code'
      and version=(saved->>'version')::int and actor=auth.uid()
      and action in ('Pass','Hold') and ai is null;
  if not found then raise exception 'FV_AI_HISTORY'; end if;
  return saved || jsonb_build_object('ai',e);
end $$;
revoke all on function public.fv_camera_move(jsonb) from public,anon;
grant execute on function public.fv_camera_move(jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
select 'FabricVision AI ready' as status;
