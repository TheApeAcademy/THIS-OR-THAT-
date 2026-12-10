\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000000f1', 'mod1@test', '{"username":"mod_author"}');
insert into public.comparisons (id, creator_id, prompt) values
  ('80000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f1', 'Tea or coffee?');
insert into public.comparison_options (id, comparison_id, side, label) values
  ('81000000-0000-0000-0000-00000000000a', '80000000-0000-0000-0000-000000000001', 'a', 'Tea'),
  ('81000000-0000-0000-0000-00000000000b', '80000000-0000-0000-0000-000000000001', 'b', 'Coffee');

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
insert into public.votes (user_id, comparison_id, option_id) values
  ('00000000-0000-0000-0000-0000000000f1', '80000000-0000-0000-0000-000000000001', '81000000-0000-0000-0000-00000000000a');
-- A user can't pre-stamp their own comment as moderated (or anything else).
insert into public.comments (id, user_id, comparison_id, option_id, body, moderation_removed_at) values
  ('82000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000f1', '80000000-0000-0000-0000-000000000001',
   '81000000-0000-0000-0000-00000000000a', 'something nasty', now());
reset role;
do $$ begin
  assert (select status from public.comments where id = '82000000-0000-0000-0000-000000000001') = 'active',
    'user stamped their own comment';
end $$;

-- The moderation function (service role, no auth.uid()) pulls it.
select set_config('request.jwt.claim.sub', '', false);
update public.comments set moderation_removed_at = now() where id = '82000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select status from public.comments where id = '82000000-0000-0000-0000-000000000001') = 'removed',
    'moderation stamp did not remove the comment';
end $$;

-- The author's "undo delete" can't bring it back.
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000f1', false);
set role authenticated;
update public.comments set status = 'active', moderation_removed_at = null
  where id = '82000000-0000-0000-0000-000000000001';
reset role;
do $$ begin
  assert (select status from public.comments where id = '82000000-0000-0000-0000-000000000001') = 'removed',
    'author restored a moderated comment';
  assert (select moderation_removed_at from public.comments where id = '82000000-0000-0000-0000-000000000001') is not null,
    'author cleared the moderation stamp';
end $$;

-- The removal notice type is allowed.
insert into public.notifications (recipient_id, type, entity_type, entity_id)
  values ('00000000-0000-0000-0000-0000000000f1', 'content_removed', 'comparison', '80000000-0000-0000-0000-000000000001');
\echo moderation_test: ok
