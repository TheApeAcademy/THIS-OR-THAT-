\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000d1', 'pop@test', '{"username":"pop_t"}');
insert into public.comparisons (id, creator_id, prompt) values
  ('70000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000d1', 'Big one?');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
set role authenticated;
do $$
begin
  update public.comparisons set verified_at = now() where id = '70000000-0000-0000-0000-000000000001';
  assert (select verified_at from public.comparisons where id = '70000000-0000-0000-0000-000000000001') is null, 'client self-verified';
end $$;
reset role;

-- Counters are maintained by definer triggers in real life; simulate that.
update public.comparisons set vote_count = 249, comment_count = 10 where id = '70000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select verified_at from public.comparisons where id = '70000000-0000-0000-0000-000000000001') is null, 'verified too early';
end $$;
update public.comparisons set vote_count = 250 where id = '70000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select verified_at from public.comparisons where id = '70000000-0000-0000-0000-000000000001') is not null, 'not verified at threshold';
  assert (select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000000d1' and type = 'debate_verified') = 1, 'creator not notified';
end $$;
update public.comparisons set vote_count = 251 where id = '70000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.notifications where type = 'debate_verified' and entity_id = '70000000-0000-0000-0000-000000000001') = 1, 'notified twice';
end $$;
\echo auto_verify_test: ok

-- error log: anyone can write via the RPC, only admins can read.
set role anon;
select public.log_error_event('client', 'boom', null, '/home', null, 'test');
do $$ begin
  begin
    perform 1 from public.error_events;
    assert false, 'anon can read error_events';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d1', false);
set role authenticated;
do $$ begin
  assert (select count(*) from public.error_events) = 0, 'non-admin reads error_events';
end $$;
reset role;
do $$ begin
  assert (select count(*) from public.error_events where message = 'boom') = 1, 'error not logged';
end $$;
\echo error_log_test: ok
