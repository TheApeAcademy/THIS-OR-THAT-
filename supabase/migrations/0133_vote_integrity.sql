-- Vote integrity, found by the QA agents (qa/):
--  * a closed poll still took votes through the API, and switches too;
--  * a vote could carry another poll's option;
--  * PATCHing votes.option_id moved a vote without moving the counts;
--  * rate limits are RLS subqueries, which see one snapshot per statement, so a
--    single 400-row insert passed a 120-an-hour limit, and a client-supplied
--    created_at in the past never counted at all;
--  * two simultaneous side switches both adjusted the same counts.

create or replace function private.poll_is_open(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.comparisons c
                 where c.id = p_id and c.status = 'active' and (c.expires_at is null or c.expires_at > now()))
$$;

-- Row triggers do see the rows the same statement already added, so counting
-- here holds for batches; the per-user lock holds it for parallel requests.
create or replace function private.guard_vote()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_api boolean := coalesce(current_setting('role', true), '') in ('authenticated', 'anon');
begin
  if tg_op = 'UPDATE' then
    -- Side switches go through change_vote(), which sets this for its own update.
    if v_api and coalesce(current_setting('app.change_vote', true), '') <> 'on' then
      new.option_id := old.option_id;
    end if;
    new.user_id := old.user_id;
    new.comparison_id := old.comparison_id;
    new.created_at := old.created_at;
    return new;
  end if;

  if not exists (select 1 from public.comparison_options o where o.id = new.option_id and o.comparison_id = new.comparison_id) then
    raise exception 'That option is not part of this poll.' using errcode = 'P0001';
  end if;
  if v_api then
    new.created_at := now();
    if not private.poll_is_open(new.comparison_id) then
      raise exception 'This poll has closed.' using errcode = 'P0001';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('vote:' || new.user_id, 0));
    if (select count(*) from public.votes v where v.user_id = new.user_id and v.created_at > now() - interval '1 hour') >= 120 then
      raise exception 'You''re voting too fast. Take a breather and come back.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists a0_guard_vote on public.votes;
create trigger a0_guard_vote before insert or update on public.votes
  for each row execute function private.guard_vote();

create or replace function private.guard_post_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(current_setting('role', true), '') = 'authenticated' then
    perform pg_advisory_xact_lock(hashtextextended('post:' || auth.uid(), 0));
    if public.recent_comparison_count() >= 30 then
      raise exception 'That''s 30 debates in a day. Come back tomorrow.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists guard_post_rate on public.comparisons;
create trigger guard_post_rate before insert on public.comparisons
  for each row execute function private.guard_post_rate();

create or replace function private.guard_comment_rate()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(current_setting('role', true), '') = 'authenticated' then
    new.created_at := now();
    perform pg_advisory_xact_lock(hashtextextended('comment:' || auth.uid(), 0));
    if public.recent_comment_count(auth.uid()) >= 40 then
      raise exception 'You''re commenting too fast. Take a breather and come back.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists a0_guard_comment_rate on public.comments;
create trigger a0_guard_comment_rate before insert on public.comments
  for each row execute function private.guard_comment_rate();

revoke execute on function private.poll_is_open(uuid) from public, anon, authenticated;
revoke execute on function private.guard_vote() from public, anon, authenticated;
revoke execute on function private.guard_post_rate() from public, anon, authenticated;
revoke execute on function private.guard_comment_rate() from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.change_vote(p_comparison_id uuid, p_option_id uuid, p_reason text DEFAULT NULL::text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_user_id uuid := auth.uid();
  v_existing_option_id uuid;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if not exists (
    select 1 from public.comparison_options
    where id = p_option_id and comparison_id = p_comparison_id
  ) then
    raise exception 'Option does not belong to this comparison';
  end if;

  if not private.poll_is_open(p_comparison_id) then
    raise exception 'This poll has closed.' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.comparisons c
    where c.id = p_comparison_id
      and c.creator_id is not null
      and public.is_blocked(v_user_id, c.creator_id)
  ) then
    raise exception 'Not allowed';
  end if;

  select option_id into v_existing_option_id
  from public.votes
  where user_id = v_user_id and comparison_id = p_comparison_id
  for update; -- two quick switches must queue up, or both move the same count

  -- No existing vote (a real race with the caller's own insert attempt) or
  -- re-picking the same option — nothing to change.
  if v_existing_option_id is null or v_existing_option_id = p_option_id then
    return;
  end if;

  if (
    select count(*) from public.vote_changes
    where user_id = v_user_id and changed_at > now() - interval '1 hour'
  ) >= 60 then
    raise exception 'Too many vote changes — try again later';
  end if;

  perform set_config('app.change_vote', 'on', true);
  update public.votes
  set option_id = p_option_id
  where user_id = v_user_id and comparison_id = p_comparison_id;
  perform set_config('app.change_vote', '', true);

  update public.comparison_options set vote_count = greatest(vote_count - 1, 0) where id = v_existing_option_id;
  update public.comparison_options set vote_count = vote_count + 1 where id = p_option_id;

  -- preference_signals opportunities were already counted once, at the
  -- original vote — only the win moves from the old option's label to the
  -- new one. Category-level preference_dna is unaffected since the vote
  -- stays within the same comparison/category.
  update public.preference_signals ps
  set wins = greatest(ps.wins - 1, 0), updated_at = now()
  from public.comparison_options co
  where co.id = v_existing_option_id
    and ps.user_id = v_user_id
    and ps.label_key = lower(btrim(co.label));

  update public.preference_signals ps
  set wins = ps.wins + 1, updated_at = now()
  from public.comparison_options co
  where co.id = p_option_id
    and ps.user_id = v_user_id
    and ps.label_key = lower(btrim(co.label));

  insert into public.vote_changes (user_id, comparison_id, from_option_id, to_option_id, reason)
  values (v_user_id, p_comparison_id, v_existing_option_id, p_option_id, nullif(btrim(p_reason), ''));
end;
$function$;

-- A Duo answer must still count when its poll closes halfway through the test.
CREATE OR REPLACE FUNCTION public.duo_answer(p_test uuid, p_comparison uuid, p_option uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t record;
  v_mine int;
  v_theirs int;
  v_other uuid;
begin
  select * into t from public.duo_tests where id = p_test;
  if t.id is null or auth.uid() not in (t.creator_id, coalesce(t.partner_id, t.creator_id)) then raise exception 'Not your Duo test'; end if;
  if not (p_comparison = any(t.comparison_ids)) then raise exception 'That debate isn''t in this test'; end if;
  if not exists (select 1 from public.comparison_options where id = p_option and comparison_id = p_comparison) then
    raise exception 'That option isn''t on this debate';
  end if;
  insert into public.duo_answers (test_id, user_id, comparison_id, option_id) values (p_test, auth.uid(), p_comparison, p_option)
  on conflict (test_id, user_id, comparison_id) do update set option_id = excluded.option_id, created_at = now();
  -- If the poll is still open, it's a real vote too (first pick only, like the feed).
  insert into public.votes (user_id, comparison_id, option_id)
  select auth.uid(), p_comparison, p_option where private.poll_is_open(p_comparison)
  on conflict (user_id, comparison_id) do nothing;

  -- Both done: tell both.
  v_other := case when auth.uid() = t.creator_id then t.partner_id else t.creator_id end;
  if v_other is null then return; end if;
  select count(*) into v_mine from public.duo_answers where test_id = p_test and user_id = auth.uid();
  select count(*) into v_theirs from public.duo_answers where test_id = p_test and user_id = v_other;
  if v_mine = 10 and v_theirs = 10 and not exists (
    select 1 from public.notifications where type = 'duo_ready' and entity_id = p_test) then
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
    values (v_other, auth.uid(), 'duo_ready', 'duo', p_test), (auth.uid(), v_other, 'duo_ready', 'duo', p_test);
  end if;
end;
$function$;
