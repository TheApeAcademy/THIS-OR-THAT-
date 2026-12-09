-- Anonymous debates: the author is never readable by other users.
\set ON_ERROR_STOP 1
\set QUIET 1

insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000c1', 'poster@test', '{"username":"poster_t"}'),
  ('00000000-0000-0000-0000-0000000000c2', 'snoop@test', '{"username":"snoop_t"}'),
  ('00000000-0000-0000-0000-0000000000c3', 'mod@test', '{"username":"mod_t"}');
update public.profiles set is_admin = true where id = '00000000-0000-0000-0000-0000000000c3';
create temp table rep_before as select reputation from public.profiles where id = '00000000-0000-0000-0000-0000000000c1';
grant select on rep_before to authenticated;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', false);
set role authenticated;
insert into public.comparisons (id, creator_id, prompt, is_anonymous, visibility)
values ('60000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1', 'Secret take?', true, 'followers');
insert into public.comparison_options (comparison_id, side, label) values
  ('60000000-0000-0000-0000-000000000001', 'a', 'Yes'),
  ('60000000-0000-0000-0000-000000000001', 'b', 'No');
do $$
declare r record;
begin
  select creator_id, visibility, is_anonymous into r from public.comparisons where id = '60000000-0000-0000-0000-000000000001';
  assert r.creator_id is null, 'author stored on the row';
  assert r.visibility = 'public', 'anonymous post kept followers-only';
  assert public.owns_comparison('60000000-0000-0000-0000-000000000001'), 'author lost ownership';
  assert (select count(*) from public.my_comparison_ids(array['60000000-0000-0000-0000-000000000001'::uuid])) = 1, 'my_comparison_ids misses own anon post';
  assert (select reputation from public.profiles where id = '00000000-0000-0000-0000-0000000000c1') = (select reputation from rep_before), 'reputation ticked on an anonymous post';

  -- Owner can still edit and lock comments.
  update public.comparisons set comments_locked = true where id = '60000000-0000-0000-0000-000000000001';
  assert (select comments_locked from public.comparisons where id = '60000000-0000-0000-0000-000000000001'), 'owner cannot update anon post';

  -- Can't unmask by flipping the flag or re-setting creator_id.
  update public.comparisons set is_anonymous = false, creator_id = '00000000-0000-0000-0000-0000000000c1'
   where id = '60000000-0000-0000-0000-000000000001';
  select creator_id, is_anonymous into r from public.comparisons where id = '60000000-0000-0000-0000-000000000001';
  assert r.creator_id is null and r.is_anonymous, 'anon post was unmasked by its owner';

  begin
    perform 1 from private.anonymous_authors;
    assert false, 'private.anonymous_authors readable';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', false);
set role authenticated;
do $$
begin
  assert not public.owns_comparison('60000000-0000-0000-0000-000000000001'), 'snoop owns it';
  assert (select count(*) from public.my_comparison_ids(array['60000000-0000-0000-0000-000000000001'::uuid])) = 0, 'snoop sees it as theirs';
  update public.comparisons set prompt = 'hacked' where id = '60000000-0000-0000-0000-000000000001';
  assert (select prompt from public.comparisons where id = '60000000-0000-0000-0000-000000000001') = 'Secret take?', 'snoop edited anon post';
  begin
    perform * from public.admin_comparison_authors(array['60000000-0000-0000-0000-000000000001'::uuid]);
    assert false, 'non-admin can see anon author';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.comparison_options (comparison_id, side, label) values ('60000000-0000-0000-0000-000000000001', 'c', 'Spam');
    assert false, 'snoop added an option';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c3', false);
set role authenticated;
do $$
begin
  assert (select author_username from public.admin_comparison_authors(array['60000000-0000-0000-0000-000000000001'::uuid])) = 'poster_t', 'admin cannot see anon author';
end $$;
reset role;

-- A normal post still works as before.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c2', false);
set role authenticated;
insert into public.comparisons (id, creator_id, prompt) values ('60000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000c2', 'Named take?');
insert into public.comparison_options (comparison_id, side, label) values
  ('60000000-0000-0000-0000-000000000002', 'a', 'A'), ('60000000-0000-0000-0000-000000000002', 'b', 'B');
do $$
begin
  assert (select creator_id from public.comparisons where id = '60000000-0000-0000-0000-000000000002') = '00000000-0000-0000-0000-0000000000c2', 'named post lost its author';
end $$;
reset role;

\echo anonymous_posts_test: ok
