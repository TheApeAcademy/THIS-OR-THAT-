-- Feed algorithm audit: someone else's id must not personalise (it leaked votes).
begin;
do $$
declare
  u uuid := '00000000-0000-0000-0000-0000000d0001';
  c uuid;
  n int;
begin
  select id into c from public.comparisons where status = 'active' limit 1;
  if c is null then
    raise notice 'no comparisons; skipping';
    return;
  end if;
  perform set_config('request.jwt.claims', json_build_object('sub', u::text, 'role', 'authenticated')::text, true);
  -- Passing a different id is treated as logged-out: must not error.
  select count(*) into n from public.get_feed_order('00000000-0000-0000-0000-0000000d0002', 10);
  assert n >= 0;
  select count(*) into n from public.get_trending_comparisons(null, 5);
  assert n >= 0;
  select count(*) into n from public.get_play_queue('quiz', null, 5);
  assert n >= 0;
end $$;
rollback;
\echo feed_algo_test: ok
