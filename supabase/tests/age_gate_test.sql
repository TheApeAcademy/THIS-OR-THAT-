-- Age gate: stamps can't be forged, under-13 is refused, onboarding can't
-- finish without confirming age.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000b1', 'adult@test', '{"username":"adult_t"}'),
  ('00000000-0000-0000-0000-0000000000b2', 'kid@test', '{"username":"kid_t"}');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b2', false);
set role authenticated;
do $$
declare ok boolean; r record;
begin
  -- Forge the stamp directly: silently ignored.
  update public.profiles set age_verified_at = now(), terms_accepted_at = now()
   where id = '00000000-0000-0000-0000-0000000000b2';
  select age_verified_at, terms_accepted_at into r from public.profiles where id = '00000000-0000-0000-0000-0000000000b2';
  assert r.age_verified_at is null and r.terms_accepted_at is null, 'age stamp was forgeable';

  -- Finish onboarding without confirming: refused.
  begin
    update public.profiles set onboarding_completed_at = now() where id = '00000000-0000-0000-0000-0000000000b2';
    assert false, 'onboarding completed without age check';
  exception when raise_exception then null;
  end;

  -- Under 13: false, nothing stored.
  ok := public.confirm_age((current_date - interval '10 years')::date);
  assert ok = false, 'under-13 accepted';
  select public.get_my_birthdate() as birthdate, age_verified_at into r from public.profiles where id = '00000000-0000-0000-0000-0000000000b2';
  assert r.birthdate is null and r.age_verified_at is null, 'under-13 data stored';

  -- Exactly 13 today is allowed; a later edit to an under-13 date is not.
  begin
    perform public.confirm_age(current_date + 1);
    assert false, 'future birthdate accepted';
  exception when raise_exception then null;
  end;
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000b1', false);
set role authenticated;
do $$
declare ok boolean; r record;
begin
  ok := public.confirm_age((current_date - interval '13 years')::date);
  assert ok, '13-year-old refused';
  select public.get_my_birthdate() as birthdate, age_verified_at, terms_accepted_at into r from public.profiles where id = '00000000-0000-0000-0000-0000000000b1';
  assert r.age_verified_at is not null and r.terms_accepted_at is not null, 'stamps not set';

  update public.profiles set onboarding_completed_at = now() where id = '00000000-0000-0000-0000-0000000000b1';

  begin
    update public.profiles set birthdate = (current_date - interval '5 years')::date where id = '00000000-0000-0000-0000-0000000000b1';
    assert false, 'birthdate edited to under 13';
  exception when raise_exception then null;
  end;

  -- Normal profile edits still work.
  update public.profiles set bio = 'hello' where id = '00000000-0000-0000-0000-0000000000b1';
  update public.profiles set birthdate = '1995-06-01' where id = '00000000-0000-0000-0000-0000000000b1';
end $$;
reset role;

set role anon;
do $$
begin
  perform public.confirm_age('1990-01-01');
  assert false, 'anon can call confirm_age';
exception when insufficient_privilege then null;
end $$;
reset role;

\echo age_gate_test: ok
