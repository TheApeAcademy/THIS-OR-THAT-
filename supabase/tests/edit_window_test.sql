\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000002a1', 'ew1@test', '{"username":"ew_author"}'),
  ('00000000-0000-0000-0000-0000000002a2', 'ew2@test', '{"username":"ew_voter"}');

-- Author creates a debate and tries to sneak in fake numbers.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a1', false);
set role authenticated;
insert into public.comparisons (id, creator_id, prompt, vote_count, comment_count, is_sponsored) values
  ('b0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000002a1', 'Tea or cofee?', 9999, 50, true);
insert into public.comparison_options (id, comparison_id, side, label, vote_count) values
  ('b1000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-000000000001', 'a', 'Tea', 500),
  ('b1000000-0000-0000-0000-00000000000b', 'b0000000-0000-0000-0000-000000000001', 'b', 'Cofee', 0);
-- ...and later tries to pump it so it auto-verifies.
update public.comparisons set vote_count = 5000, comment_count = 99, is_sponsored = true, prompt = 'bait'
  where id = 'b0000000-0000-0000-0000-000000000001';
-- Fixes the typo inside the window (allowed).
select public.edit_comparison('b0000000-0000-0000-0000-000000000001', 'Tea or coffee?',
  '[{"id":"b1000000-0000-0000-0000-00000000000a","label":"Tea"},{"id":"b1000000-0000-0000-0000-00000000000b","label":"Coffee"}]');
reset role;

do $$ begin
  assert (select vote_count from public.comparisons where id = 'b0000000-0000-0000-0000-000000000001') = 0, 'forged vote_count kept';
  assert (select comment_count from public.comparisons where id = 'b0000000-0000-0000-0000-000000000001') = 0, 'forged comment_count kept';
  assert (select not is_sponsored from public.comparisons where id = 'b0000000-0000-0000-0000-000000000001'), 'self-sponsored';
  assert (select verified_at is null from public.comparisons where id = 'b0000000-0000-0000-0000-000000000001'), 'forged verify';
  assert (select vote_count from public.comparison_options where id = 'b1000000-0000-0000-0000-00000000000a') = 0, 'forged option votes';
  assert (select prompt from public.comparisons where id = 'b0000000-0000-0000-0000-000000000001') = 'Tea or coffee?', 'edit failed';
  assert (select label from public.comparison_options where id = 'b1000000-0000-0000-0000-00000000000b') = 'Coffee', 'label edit failed';
end $$;

-- Someone votes: counters still move (database functions), wording locks.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a2', false);
set role authenticated;
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-0000000002a2', 'b0000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-00000000000a');
-- A non-owner can't edit at all.
do $$ begin
  perform public.edit_comparison('b0000000-0000-0000-0000-000000000001', 'hacked', '[]');
  raise exception 'non-owner edited';
exception when sqlstate 'P0001' then null;
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a1', false);
set role authenticated;
do $$ begin
  perform public.edit_comparison('b0000000-0000-0000-0000-000000000001', 'Coffee or tea?', '[]');
  raise exception 'edited after a vote';
exception when sqlstate 'P0001' then
  assert sqlerrm like '%already voted%', sqlerrm;
end $$;
-- Owner-allowed settings still work.
update public.comparisons set comments_locked = true where id = 'b0000000-0000-0000-0000-000000000001';
reset role;

do $$ begin
  assert (select vote_count from public.comparisons where id = 'b0000000-0000-0000-0000-000000000001') = 1, 'vote not counted';
  assert (select vote_count from public.comparison_options where id = 'b1000000-0000-0000-0000-00000000000a') = 1, 'option vote not counted';
  assert (select comments_locked from public.comparisons where id = 'b0000000-0000-0000-0000-000000000001'), 'owner setting blocked';
end $$;

-- Window closes after 10 minutes even with no votes.
insert into public.comparisons (id, creator_id, prompt, created_at) values
  ('b0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000002a1', 'Old one', now() - interval '11 minutes');
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000002a1', false);
set role authenticated;
do $$ begin
  perform public.edit_comparison('b0000000-0000-0000-0000-000000000002', 'New words', '[]');
  raise exception 'edited after window';
exception when sqlstate 'P0001' then
  assert sqlerrm like '%window%', sqlerrm;
end $$;
reset role;
\echo edit_window_test: ok
