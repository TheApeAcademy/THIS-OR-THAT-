-- Creator: cancel (delete) a poll that hasn't gone live yet.
create or replace function public.cancel_scheduled(p_id uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  delete from public.comparisons where id = p_id and status = 'scheduled' and creator_id = auth.uid();
  if not found then raise exception 'Not your scheduled poll'; end if;
end;
$function$;
revoke all on function public.cancel_scheduled(uuid) from public, anon;
grant execute on function public.cancel_scheduled(uuid) to authenticated;
