-- Anonymity tests. Runs as real API roles under RLS against a database
-- built by run_migrations.sh. Any failed assert aborts with its message.
--   supabase/tests/run_tests.sh
\set ON_ERROR_STOP 1
\set QUIET 1

-- ------------------------------------------------------------
-- Fixtures (as the database owner)
-- ------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test', '{"username":"alice_t"}'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test', '{"username":"bob_t"}'),
  ('00000000-0000-0000-0000-00000000000c', 'carol@test', '{"username":"carol_t"}'),
  ('00000000-0000-0000-0000-00000000000d', 'dave@test', '{"username":"dave_t"}'),
  ('00000000-0000-0000-0000-00000000000e', 'mallory@test', '{"username":"mallory_t"}');

update public.profiles set anonymous_mode = true where id = '00000000-0000-0000-0000-00000000000c';

insert into public.comparisons (id, creator_id, prompt) values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000d', 'Nigeria or Ghana jollof?'),
  ('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000d', 'Cats or dogs?');
insert into public.comparison_options (id, comparison_id, side, label) values
  ('20000000-0000-0000-0000-00000000001a', '10000000-0000-0000-0000-000000000001', 'a', 'Nigeria'),
  ('20000000-0000-0000-0000-00000000001b', '10000000-0000-0000-0000-000000000001', 'b', 'Ghana'),
  ('20000000-0000-0000-0000-00000000002a', '10000000-0000-0000-0000-000000000002', 'a', 'Cats'),
  ('20000000-0000-0000-0000-00000000002b', '10000000-0000-0000-0000-000000000002', 'b', 'Dogs');

-- ------------------------------------------------------------
-- Voting, as each user through RLS
-- ------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000001a'),
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-00000000002a');
insert into public.comments (user_id, comparison_id, option_id, body) values
  ('00000000-0000-0000-0000-00000000000a', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000001a', 'Nigerian jollof, no contest.');
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
set role authenticated;
-- Bob votes Ghana privately on the touchy one, publicly on cats/dogs.
insert into public.votes (user_id, comparison_id, option_id, is_private) values
  ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000001b', true),
  ('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-00000000002b', false);
insert into public.comments (id, user_id, comparison_id, option_id, body, is_anonymous) values
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000001b', 'Honestly Ghana wins and you all know it.', true),
  ('30000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000001b', 'Second masked comment, same thread.', true),
  ('30000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-00000000002b', 'Dogs. Masked here too.', true);

do $$

begin
  -- Author can still edit and delete their own masked comment.
  update public.comments set body = 'Honestly Ghana wins, edited.', edited_at = now()
   where id = '30000000-0000-0000-0000-000000000001';
  assert (select count(*) from public.comments where id = '30000000-0000-0000-0000-000000000001' and body like '%edited%') = 1,
    'author could not edit own masked comment';
  -- And sees them as theirs.
  assert (select bool_and(is_mine) from public.get_comments(array['10000000-0000-0000-0000-000000000001'::uuid]) where is_anonymous),
    'author does not see own masked comments as is_mine';
end $$;
reset role;

-- Delete (soft) and undo, as the author, through RLS. Both used to fail.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
do $$
begin
  update public.comments set status = 'removed' where author_id = '00000000-0000-0000-0000-00000000000a';
  update public.comments set status = 'active' where author_id = '00000000-0000-0000-0000-00000000000a';
  assert (select status from public.comments where author_id = '00000000-0000-0000-0000-00000000000a') = 'active',
    'delete/undo round trip failed';
end $$;
reset role;

-- Carol is in anonymous mode and asks for nothing: everything is masked/private anyway.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000c', false);
set role authenticated;
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-00000000002a');
insert into public.comments (id, user_id, comparison_id, option_id, body) values
  ('30000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-00000000000c', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-00000000002a', 'Cats, from anonymous mode. @alice_t agree?');
reset role;

do $$
begin
  assert (select is_private from public.votes where user_id = '00000000-0000-0000-0000-00000000000c'),
    'anonymous mode did not force the vote private';
  assert (select is_anonymous and author_id is null and anon_handle is not null
          from public.comments where id = '30000000-0000-0000-0000-000000000004'),
    'anonymous mode did not force the comment masked';
end $$;

-- ------------------------------------------------------------
-- What another user (Mallory) can see
-- ------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000e', false);
set role authenticated;

-- 1. The raw user_id column is not readable at all.
do $$
begin
  begin
    perform user_id from public.comments limit 1;
    assert false, 'comments.user_id is readable by other users';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.comments where user_id = '00000000-0000-0000-0000-00000000000b';
    assert false, 'comments can be filtered by user_id';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 2. Masked comments have no author through any public column or RPC.
do $$
declare
  h1 text; h2 text; h3 text;
begin
  assert (select count(*) from public.comments where is_anonymous and author_id is not null) = 0,
    'masked comment exposes author_id';
  assert (select count(*) from public.get_comments(array[
            '10000000-0000-0000-0000-000000000001'::uuid, '10000000-0000-0000-0000-000000000002'::uuid])
          where is_anonymous and (author_id is not null or author_username is not null or is_mine)) = 0,
    'get_comments leaks a masked author';
  -- Normal comments do show their author.
  assert (select author_username from public.get_comments(array['10000000-0000-0000-0000-000000000001'::uuid])
          where not is_anonymous) = 'alice_t',
    'normal comment lost its author';

  -- 3. Same mask within a thread, a different one across threads.
  select anon_handle into h1 from public.comments where id = '30000000-0000-0000-0000-000000000001';
  select anon_handle into h2 from public.comments where id = '30000000-0000-0000-0000-000000000002';
  select anon_handle into h3 from public.comments where id = '30000000-0000-0000-0000-000000000003';
  assert h1 = h2, 'mask changed within the same comparison';
  assert h1 <> h3, 'mask is the same across comparisons (linkable)';
  assert h1 !~* 'bob', 'mask contains the username';

  -- 4. The mask can't be computed by a client.
  begin
    perform public.anon_handle('00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001');
    assert false, 'anon_handle() is callable by clients';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 5. The throwaway-account attack on card compare. Mallory votes, then
--    compares herself against Bob to read his picks.
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-00000000000e', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-00000000001a'),
  ('00000000-0000-0000-0000-00000000000e', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-00000000002a');
do $$
declare r jsonb;
begin
  r := public.compare_users('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000e');
  assert (r->>'shared_comparisons')::int = 1, 'private vote counted in compare: ' || r::text;
  assert r::text not like '%Ghana%', 'private pick (Ghana) leaked through compare: ' || r::text;
  assert r::text like '%Dogs%', 'public pick missing from compare: ' || r::text;

  r := public.compare_users('00000000-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-00000000000e');
  assert (r->>'shared_comparisons')::int = 0, 'anonymous-mode account is comparable: ' || r::text;
end $$;

-- 6. Moderation RPC is admins only.
do $$
begin
  begin
    perform * from public.admin_get_comments(array['30000000-0000-0000-0000-000000000001'::uuid]);
    assert false, 'non-admin can unmask comments';
  exception when raise_exception then null;
  end;
end $$;
reset role;

-- ------------------------------------------------------------
-- Logged-out visitors
-- ------------------------------------------------------------
select set_config('request.jwt.claim.sub', '', false);
set role anon;
do $$
begin
  assert (select count(*) from public.get_comments(array['10000000-0000-0000-0000-000000000001'::uuid])) = 3,
    'visitor cannot read the debate';
  assert (select count(*) from public.get_comments(array['10000000-0000-0000-0000-000000000001'::uuid])
          where is_anonymous and author_username is not null) = 0,
    'visitor sees a masked author';
  assert (select count(*) from public.get_comments(array['10000000-0000-0000-0000-000000000001'::uuid], 1)) = 1,
    'top-N preview did not limit';
end $$;
reset role;

-- ------------------------------------------------------------
-- Notifications and Realtime
-- ------------------------------------------------------------
do $$
begin
  -- Dave (creator) got notified about Bob's masked comments with no actor.
  assert (select count(*) from public.notifications
          where recipient_id = '00000000-0000-0000-0000-00000000000d'
            and type = 'comment_comparison'
            and actor_id = '00000000-0000-0000-0000-00000000000b') = 0,
    'masked comment notification names its author';
  -- Carol's masked @mention still reaches Alice, without naming Carol.
  assert (select count(*) from public.notifications
          where recipient_id = '00000000-0000-0000-0000-00000000000a' and type = 'mention' and actor_id is null) = 1,
    'masked mention missing or names its author';
  assert not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'comments'),
    'comments are still in the Realtime publication';
end $$;

-- ------------------------------------------------------------
-- Blocks still bite through a mask
-- ------------------------------------------------------------
insert into public.blocks (blocker_id, blocked_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
do $$
begin
  assert (select count(*) from public.get_comments(array['10000000-0000-0000-0000-000000000001'::uuid])
          where body like '%Ghana%') = 0,
    'blocked author''s masked comment still visible to the blocker';
end $$;
reset role;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000b', false);
set role authenticated;
do $$
begin
  -- Bob replying to Alice's comment across the block must fail (this was
  -- the always-false pc.id = pc.parent_comment_id check).
  begin
    insert into public.comments (user_id, comparison_id, option_id, parent_comment_id, body, is_anonymous)
    select '00000000-0000-0000-0000-00000000000b', '10000000-0000-0000-0000-000000000001',
           '20000000-0000-0000-0000-00000000001b', id, 'reply across a block', true
    from public.comments where author_id = '00000000-0000-0000-0000-00000000000a' limit 1;
    assert false, 'reply across a block was allowed';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- ------------------------------------------------------------
-- Switching anonymous mode on covers the past; off never unmasks
-- ------------------------------------------------------------
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-00000000000a', false);
set role authenticated;
do $$
begin
  perform public.set_anonymous_mode(true);
  assert (select bool_and(is_anonymous) from public.comments where author_id is null and anon_handle is not null), 'x';
  assert not exists (select 1 from public.comments where author_id = '00000000-0000-0000-0000-00000000000a'),
    'turning anonymous mode on left an old comment unmasked';
  perform public.set_anonymous_mode(false);
  assert not exists (select 1 from public.comments where author_id = '00000000-0000-0000-0000-00000000000a'),
    'turning anonymous mode off unmasked old comments';
  -- A single pick can go private and back.
  perform public.set_vote_privacy('10000000-0000-0000-0000-000000000002', false);
  assert not (select is_private from public.votes where comparison_id = '10000000-0000-0000-0000-000000000002'),
    'could not make a pick public again with anonymous mode off';
end $$;
reset role;

do $$
begin
  assert (select bool_and(is_private) from public.votes v
          join public.profiles p on p.id = v.user_id
          where p.username = 'alice_t' and v.comparison_id = '10000000-0000-0000-0000-000000000001'),
    'turning anonymous mode on left an old vote public';
end $$;

\echo 'anonymity_test: all assertions passed'
