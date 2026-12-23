\set ON_ERROR_STOP 1
\set QUIET 1
-- Nobody promotes themselves (0131), and birthdates stay private (0132).
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000009d1', 'pg1@test', '{"username":"pg_mallory"}'),
  ('00000000-0000-0000-0000-0000000009d2', 'pg2@test', '{"username":"pg_admin"}');
update public.profiles set birthdate = '2000-07-30', suspended_at = now() where id = '00000000-0000-0000-0000-0000000009d1';
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000009d2';

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000009d1', false);
set role authenticated;
update public.profiles set is_admin = true, is_pro = true, pro_expires_at = now() + interval '9 years', suspended_at = null,
  verification_type = 'identity', reputation = 9999, follower_count = 9999, bio = 'still mine to edit'
  where id = '00000000-0000-0000-0000-0000000009d1';
do $$ begin
  perform birthdate from public.profiles limit 1;
  raise exception 'birthdate is readable';
exception when insufficient_privilege then null; end $$;
do $$ begin
  assert public.get_my_birthdate() = '2000-07-30', 'the owner lost their own birthdate';
  assert (select zodiac_sign from public.profiles where id = '00000000-0000-0000-0000-0000000009d1') = 'Leo', 'wrong star sign';
end $$;
update public.profiles set show_zodiac = false where id = '00000000-0000-0000-0000-0000000009d1';
do $$ begin
  assert (select zodiac_sign from public.profiles where id = '00000000-0000-0000-0000-0000000009d1') is null, 'hidden star sign still public';
end $$;
reset role;
do $$ declare p public.profiles; begin
  select * into p from public.profiles where id = '00000000-0000-0000-0000-0000000009d1';
  assert not p.is_admin, 'a user made themselves admin';
  assert not p.is_pro and p.pro_expires_at is null, 'a user gave themselves Pro';
  assert p.suspended_at is not null, 'a user lifted their own suspension';
  assert p.verification_type = 'none' and p.reputation <> 9999 and p.follower_count <> 9999, 'a user faked their standing';
  assert p.bio = 'still mine to edit', 'the guard blocked a normal edit';
end $$;

-- A real admin can still suspend and verify, but not mint another admin.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000009d2', false);
set role authenticated;
update public.profiles set suspended_at = null, verification_type = 'identity', is_admin = true where id = '00000000-0000-0000-0000-0000000009d1';
reset role;
do $$ declare p public.profiles; begin
  select * into p from public.profiles where id = '00000000-0000-0000-0000-0000000009d1';
  assert p.suspended_at is null and p.verification_type = 'identity', 'an admin lost their moderation powers';
  assert not p.is_admin, 'an admin minted another admin through the API';
end $$;
select set_config('request.jwt.claim.sub', '', false);
\echo 'profile_guard_test: ok'
