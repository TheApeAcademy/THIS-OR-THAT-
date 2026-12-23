-- Play-mode scoring can't be faked. Runs after the migrations (fresh
-- fixtures with their own ids, so it doesn't depend on other test files).
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000a1', 'honest@test', '{"username":"honest_t"}'),
  ('00000000-0000-0000-0000-0000000000a2', 'cheater@test', '{"username":"cheater_t"}');

insert into public.comparisons (id, prompt, subject, correct_side) values
  ('40000000-0000-0000-0000-000000000001', 'Smallest unit of an element?', 'science', 'a');
insert into public.comparison_options (id, comparison_id, side, label) values
  ('50000000-0000-0000-0000-00000000001a', '40000000-0000-0000-0000-000000000001', 'a', 'Atom'),
  ('50000000-0000-0000-0000-00000000001b', '40000000-0000-0000-0000-000000000001', 'b', 'Molecule');

-- The cheater answers wrong, then claims it was right, over and over.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a2', false);
set role authenticated;
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-0000000000a2', '40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-00000000001b');
do $$
begin
  for i in 1..5 loop
    perform public.record_play_answer('40000000-0000-0000-0000-000000000001', 'science', true);
  end loop;

  begin
    perform public.bump_play_streak('00000000-0000-0000-0000-0000000000a1', false);
    assert false, 'a user can call bump_play_streak on anyone';
  exception when insufficient_privilege then null;
  end;

  begin
    insert into public.play_answers (user_id, comparison_id, subject, correct)
    values ('00000000-0000-0000-0000-0000000000a2', '40000000-0000-0000-0000-000000000001', 'science', true);
    assert false, 'play_answers accepts direct inserts';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$
begin
  -- 1 = the normal +1 for casting a vote; none of the five fake "correct" claims.
  assert (select reputation from public.profiles where username = 'cheater_t') = 1,
    'claiming a wrong answer was correct earned reputation';
  assert (select correct from public.play_stats where user_id = '00000000-0000-0000-0000-0000000000a2') = 0,
    'claimed-correct wrong answer counted as correct';
  assert (select total from public.play_stats where user_id = '00000000-0000-0000-0000-0000000000a2') = 1,
    'one question was graded more than once';
end $$;

-- An honest right answer still scores.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-0000000000a1', '40000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-00000000001a');
do $$
begin
  -- Even if the client wrongly reports false, the database grades it.
  perform public.record_play_answer('40000000-0000-0000-0000-000000000001', 'science', false);
end $$;
reset role;

do $$
begin
  -- +1 for the vote, +3 for the right answer.
  assert (select reputation from public.profiles where username = 'honest_t') = 4,
    'a correct answer did not score';
  assert (select play_streak from public.profiles where username = 'honest_t') = 1,
    'a correct answer did not extend the play streak';
end $$;

-- Logged-out visitors can't touch streaks.
select set_config('request.jwt.claim.sub', '', false);
set role anon;
do $$
begin
  begin
    perform public.bump_play_streak('00000000-0000-0000-0000-0000000000a1', false);
    assert false, 'anon can call bump_play_streak';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- The Play queue skips what you've answered and counts subjects in SQL.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
do $$
begin
  assert not exists (
    select 1 from public.get_play_queue('trivia', null, 50) q
    where q.comparison_id = '40000000-0000-0000-0000-000000000001'
  ), 'play queue served a question already answered';
  assert (select coalesce(sum(n), 0) from public.get_trivia_subject_counts()) >= 1,
    'trivia subject counts are empty';
end $$;
reset role;

-- The onboarding deck picks two-option debates per chosen category, and only
-- ones where both sides have a real photo (0129).
update public.comparison_options set image_url = 'https://example.test/' || id || '.jpg' where image_url is null;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', false);
set role authenticated;
do $$
declare v_n int;
begin
  select count(*) into v_n from public.get_onboarding_deck(
    array(select distinct category_id from public.comparisons where category_id is not null), 2);
  assert v_n >= 1, 'onboarding deck came back empty';
end $$;
reset role;

\echo 'play_test: all assertions passed'
