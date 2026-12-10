\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000001a1', 'ft1@test', '{"username":"ft_one"}'),
  ('00000000-0000-0000-0000-0000000001a2', 'ft2@test', '{"username":"ft_two"}');
insert into public.comparisons (id, creator_id, prompt) values
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000001a1', 'Jollof or fried rice?');
insert into public.comparison_options (id, comparison_id, side, label) values
  ('a1000000-0000-0000-0000-00000000000a', 'a0000000-0000-0000-0000-000000000001', 'a', 'Jollof'),
  ('a1000000-0000-0000-0000-00000000000b', 'a0000000-0000-0000-0000-000000000001', 'b', 'Fried rice');
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-0000000001a1', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000001a2', 'a0000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-00000000000b');

create temp table rep0 as select id, reputation from public.profiles
  where id in ('00000000-0000-0000-0000-0000000001a1', '00000000-0000-0000-0000-0000000001a2');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001a2', false);
set role authenticated;
insert into public.comments (id, user_id, comparison_id, option_id, body) values
  ('a2000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000001a2', 'a0000000-0000-0000-0000-000000000001',
   'a1000000-0000-0000-0000-00000000000b', 'Fried rice is cleaner, period');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000001a1', false);
set role authenticated;
insert into public.comments (id, user_id, comparison_id, option_id, body) values
  ('a2000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000001a1', 'a0000000-0000-0000-0000-000000000001',
   'a1000000-0000-0000-0000-00000000000a', 'Jollof wins and you know it');
reset role;

do $$ begin
  assert exists (select 1 from public.achievements where user_id = '00000000-0000-0000-0000-0000000001a2' and type = 'first_take'),
    'first commenter did not get first_take';
  assert not exists (select 1 from public.achievements where user_id = '00000000-0000-0000-0000-0000000001a1' and type = 'first_take'),
    'second commenter got first_take';
  -- +1 for any comment, +3 for the first take
  assert (select p.reputation - r.reputation from public.profiles p join rep0 r using (id)
          where p.id = '00000000-0000-0000-0000-0000000001a2') = 4, 'first take rep wrong';
  assert (select p.reputation - r.reputation from public.profiles p join rep0 r using (id)
          where p.id = '00000000-0000-0000-0000-0000000001a1') = 1, 'normal comment rep wrong';
end $$;
\echo first_take_test: ok
