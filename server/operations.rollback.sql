-- Destructive for v2 only. Archive v2 data first. No CASCADE.
begin;
drop function public.fv_operations(text,jsonb);
drop table public.fv2_signal;
drop function fv2.visible(uuid);
drop table fv2.events,fv2.cards,fv2.assignments,fv2.shifts;
drop schema fv2;
commit;
