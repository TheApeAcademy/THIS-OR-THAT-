\set ON_ERROR_STOP 1
\set QUIET 1
-- Debates written straight through the API are still screened (0130).
create schema if not exists net;
create table if not exists net.calls (id bigserial primary key, body jsonb, headers jsonb);
create or replace function net.http_post(url text, body jsonb, headers jsonb, timeout_milliseconds int) returns bigint
  language sql security definer as $$ insert into net.calls (body, headers) values (body, headers) returning id $$;
grant usage on schema net to authenticated;
insert into private.push_config (id, function_url, secret, vapid_public, vapid_private, moderate_url)
  values (true, 'http://stub/send-push', 'test', 'x', 'x', 'http://stub/moderate-text')
  on conflict (id) do update set moderate_url = excluded.moderate_url;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000009e1', 'pm1@test', '{"username":"pm_author"}');
truncate net.calls;

select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000009e1', false);
set role authenticated;
insert into public.comparisons (id, creator_id, prompt, moderation_removed_at) values
  ('90000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000009e1', 'Beach or snow?', now());
insert into public.comparison_options (id, comparison_id, side, label) values
  ('91000000-0000-0000-0000-00000000000a', '90000000-0000-0000-0000-000000000001', 'a', 'Beach'),
  ('91000000-0000-0000-0000-00000000000b', '90000000-0000-0000-0000-000000000001', 'b', 'Snow');
reset role;
do $$ begin
  assert (select count(*) from net.calls where body ->> 'table' = 'comparisons'
          and body ->> 'id' = '90000000-0000-0000-0000-000000000001') = 1, 'a new debate was not screened exactly once';
  assert (select status from public.comparisons where id = '90000000-0000-0000-0000-000000000001') = 'active',
    'an author stamped their own debate as moderated';
end $$;

-- Swapping the question afterwards is screened as well.
set role authenticated;
select public.edit_comparison('90000000-0000-0000-0000-000000000001', 'Something else?',
  '[{"id":"91000000-0000-0000-0000-00000000000a","label":"Beach"},{"id":"91000000-0000-0000-0000-00000000000b","label":"Snow"}]');
reset role;
do $$ begin assert (select count(*) from net.calls) = 2, 'an edited question was not screened again'; end $$;

-- The screening function (no auth.uid()) pulls it, and the author can't undo that.
select set_config('request.jwt.claim.sub', '', false);
update public.comparisons set moderation_removed_at = now() where id = '90000000-0000-0000-0000-000000000001';
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000009e1', false);
set role authenticated;
update public.comparisons set status = 'active', moderation_removed_at = null where id = '90000000-0000-0000-0000-000000000001';
reset role;
do $$ begin
  assert (select status from public.comparisons where id = '90000000-0000-0000-0000-000000000001') = 'removed',
    'an author restored a debate moderation had pulled';
end $$;
select set_config('request.jwt.claim.sub', '', false);
\echo 'post_moderation_test: ok'
