\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000003a1', 'th1@test', '{"username":"th_one"}'),
  ('00000000-0000-0000-0000-0000000003a2', 'th2@test', '{"username":"th_two"}');

-- Same topic regardless of order, case, punctuation.
do $$ begin
  assert public.topic_key_for(array['Pele', 'Maradona']) = public.topic_key_for(array['maradona!', '  PELE']), 'keys differ';
  assert public.topic_key_for(array['The Beatles', 'Stones']) = public.topic_key_for(array['beatles', 'stones']), 'leading the';
  assert public.topic_key_for(array['Only one']) is null, 'single label keyed';
end $$;

-- The original.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000003a1', false);
set role authenticated;
insert into public.comparisons (id, creator_id, prompt, heat, verified_at) values
  ('c0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000003a1', 'Pele or Maradona?', 999, now());
insert into public.comparison_options (comparison_id, side, label) values
  ('c0000000-0000-0000-0000-000000000001', 'a', 'Pele'),
  ('c0000000-0000-0000-0000-000000000001', 'b', 'Maradona');
reset role;

do $$
declare j jsonb;
begin
  assert (select heat from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') = 0, 'client set heat';
  assert (select verified_at from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') is null, 'client self-verified';
  assert (select topic_key from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') = 'maradona | pele', 'topic key not set';

  j := public.find_topic_conflict(array['MARADONA', 'pele'], 'GOAT?', 'this_or_that', null);
  assert (j->'conflict'->>'id')::uuid = 'c0000000-0000-0000-0000-000000000001', 'duplicate not found';
  assert (j->>'root_id')::uuid = 'c0000000-0000-0000-0000-000000000001', 'root not found';

  j := public.find_topic_conflict(array['Maradona', 'Pele'], null, 'this_or_that', 'Career goals only');
  assert j->'conflict' = 'null'::jsonb, 'new angle blocked';
  assert public.find_topic_conflict(array['Zebra crossing', 'Pelican crossing'], null, null, null)->'conflict' = 'null'::jsonb, 'unrelated blocked';
end $$;

-- An angle, linked to the original.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000003a2', false);
set role authenticated;
insert into public.comparisons (id, creator_id, prompt, parent_id, angle) values
  ('c0000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000003a2', 'Who has more?',
   'c0000000-0000-0000-0000-000000000001', '  Career goals ONLY ');
insert into public.comparison_options (comparison_id, side, label) values
  ('c0000000-0000-0000-0000-000000000002', 'a', 'Maradona'),
  ('c0000000-0000-0000-0000-000000000002', 'b', 'Pele');
-- The author can't re-parent or re-angle later.
update public.comparisons set parent_id = null, angle = 'other' where id = 'c0000000-0000-0000-0000-000000000002';
-- An angle on nothing real is dropped.
insert into public.comparisons (id, creator_id, prompt, parent_id, angle) values
  ('c0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000003a2', 'x',
   'c0000000-0000-0000-0000-0000000000ff', 'fake');
reset role;

do $$ begin
  assert (select parent_id from public.comparisons where id = 'c0000000-0000-0000-0000-000000000002') = 'c0000000-0000-0000-0000-000000000001', 'angle not linked';
  assert (select angle_key from public.comparisons where id = 'c0000000-0000-0000-0000-000000000002') = 'career goals only', 'angle key';
  assert (select angle from public.comparisons where id = 'c0000000-0000-0000-0000-000000000003') is null, 'orphan angle kept';
  assert (public.find_topic_conflict(array['Maradona', 'Pele'], null, null, 'career goals only!')->'conflict'->>'id')::uuid
    = 'c0000000-0000-0000-0000-000000000002', 'duplicate angle allowed';
end $$;

-- Heat: 20 voters on the angle, which also heats the original.
insert into auth.users (id, email)
select gen_random_uuid(), 'heatvoter' || g || '@test' from generate_series(1, 20) g;
insert into public.votes (user_id, comparison_id, option_id)
select u.id, 'c0000000-0000-0000-0000-000000000002',
       (select id from public.comparison_options where comparison_id = 'c0000000-0000-0000-0000-000000000002' and side = 'a')
from auth.users u where u.email like 'heatvoter%';

select private.recompute_heat();
do $$ begin
  assert (select heat from public.comparisons where id = 'c0000000-0000-0000-0000-000000000002') between 19 and 20.01, 'angle heat';
  assert (select heat from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') between 19 and 20.01, 'heat not rolled up';
  assert (select trending_since from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') is not null, 'not trending';
end $$;

-- Verify: top 2% in 3 of the last 4 weeks.
insert into private.topic_heat_weekly (comparison_id, week, heat, pct)
select 'c0000000-0000-0000-0000-000000000001', date_trunc('week', now())::date - d, 500, 0.99
from unnest(array[7, 14, 21]) d;
select private.weekly_verify();
do $$ begin
  assert (select verified_at from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') is not null, 'not verified';
  assert (select count(*) from public.notifications where type = 'debate_verified'
          and entity_id = 'c0000000-0000-0000-0000-000000000001') = 1, 'author not told';
  assert (select verified_at from public.comparisons where id = 'c0000000-0000-0000-0000-000000000002') is null, 'angle verified';
end $$;

-- Unverify after 8 cold weeks.
update public.comparisons set verified_at = now() - interval '10 weeks' where id = 'c0000000-0000-0000-0000-000000000001';
delete from private.topic_heat_weekly where comparison_id = 'c0000000-0000-0000-0000-000000000001';
delete from public.votes where comparison_id = 'c0000000-0000-0000-0000-000000000002';
select private.weekly_verify();
do $$ begin
  assert (select verified_at from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') is null, 'cold topic kept verified';
end $$;

-- Heat drains to zero and trending clears.
select private.recompute_heat();
do $$ begin
  assert (select heat from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') = 0, 'heat not drained';
  assert (select trending_since from public.comparisons where id = 'c0000000-0000-0000-0000-000000000001') is null, 'still trending';
end $$;
\echo topic_heat_test: ok

-- Trivia keys include the question.
do $$
begin
  assert public.topic_key_for(array['Mercury', 'Venus'], 'Which spins slower?', 'this_or_that', true)
      <> public.topic_key_for(array['Mercury', 'Venus'], 'Which is hotter?', 'this_or_that', true), 'quiz questions collide';
  assert public.topic_key_for(array['Mercury', 'Venus'], 'Which spins slower?', 'this_or_that', true)
      <> public.topic_key_for(array['Mercury', 'Venus'], 'Which spins slower?', 'this_or_that', false), 'quiz vs debate collide';
  assert public.topic_key_for(array['Venus', 'Mercury'], 'Which spins SLOWER', 'this_or_that', true)
       = public.topic_key_for(array['mercury', 'venus'], 'which spins slower?', 'this_or_that', true), 'same quiz differs';
end $$;
