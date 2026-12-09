\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000e1', 'pa@test', '{"username":"push_a"}'),
  ('00000000-0000-0000-0000-0000000000e2', 'pb@test', '{"username":"push_b"}');

-- Save a device as A.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', false);
set role authenticated;
select public.save_push_subscription('https://push.example/abc', 'k1', 'a1', 'ua');
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 1, 'A cannot see own subscription';
  begin
    perform public.save_push_subscription('http://insecure', 'k', 'a');
    assert false, 'non-https endpoint accepted';
  exception when raise_exception then null;
  end;
end $$;
reset role;

-- B can't see A's devices; signing in as B on the same browser moves it.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e2', false);
set role authenticated;
do $$ begin
  assert (select count(*) from public.push_subscriptions) = 0, 'B can see A''s subscriptions';
end $$;
select public.save_push_subscription('https://push.example/abc', 'k2', 'a2', 'ua');
reset role;
do $$ begin
  assert (select user_id from public.push_subscriptions where endpoint = 'https://push.example/abc')
    = '00000000-0000-0000-0000-0000000000e2', 'shared device kept the previous owner';
  assert (select count(*) from public.push_subscriptions) = 1, 'duplicate endpoint row';
end $$;

-- Anon can't touch subscriptions; the config table is out of reach.
set role anon;
do $$ begin
  begin
    perform public.save_push_subscription('https://x.example/1', 'k', 'a');
    assert false, 'anon saved a subscription';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set role authenticated;
do $$ begin
  begin
    perform 1 from private.push_config;
    assert false, 'push secret readable';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.get_push_config();
    assert false, 'push config readable by users';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- A notification for someone with a device must still insert cleanly even
-- when push isn't configured (no pg_net / no config row here).
insert into public.notifications (recipient_id, type) values ('00000000-0000-0000-0000-0000000000e2', 'follow');
do $$ begin
  assert (select count(*) from public.notifications where recipient_id = '00000000-0000-0000-0000-0000000000e2') = 1, 'notification insert broke';
end $$;
\echo push_test: ok
