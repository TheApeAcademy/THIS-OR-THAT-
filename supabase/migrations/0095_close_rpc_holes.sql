-- Close RPC holes found by the Supabase security advisor.
--
-- Root cause for the first two: in Postgres every function is executable
-- by PUBLIC unless that grant is revoked, and anon/authenticated inherit
-- it. Earlier migrations revoked execute "from anon, authenticated" only,
-- which left the PUBLIC grant in place, so those revokes never did
-- anything.

-- ============================================================
-- bump_play_streak: anyone (logged out included) could reset anyone's
-- Play streak to 0, or inflate their own. It's only meant to be called
-- from record_play_answer and record_prediction (security definer, owner
-- privileges), so no API role needs it.
-- ============================================================
revoke execute on function public.bump_play_streak(uuid, boolean) from public, anon, authenticated;

-- ============================================================
-- record_play_answer: the client said whether its own answer was correct,
-- so calling it in a loop with p_correct = true farmed +3 reputation per
-- call and topped the leaderboards. It now grades the answer itself from
-- the caller's vote and the comparison's correct_side, and only the first
-- graded answer per question counts (no re-voting your way to points).
-- The signature is unchanged so the app keeps working; p_correct and
-- p_subject are ignored in favor of what the database knows.
-- ============================================================
create or replace function public.record_play_answer(
  p_comparison_id uuid,
  p_subject text,
  p_correct boolean
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_subject text;
  v_correct_side text;
  v_voted_side text;
  v_correct boolean;
  v_total_correct int;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  select c.subject, c.correct_side into v_subject, v_correct_side
  from public.comparisons c where c.id = p_comparison_id;
  if not found then
    raise exception 'No such question.';
  end if;

  -- Classic (ungraded) comparison: nothing to score.
  if v_correct_side is null then
    perform public.bump_streak(v_user_id);
    return;
  end if;

  -- Already graded once: the first answer is the one that counts.
  if exists (
    select 1 from public.play_answers
    where user_id = v_user_id and comparison_id = p_comparison_id and correct is not null
  ) then
    return;
  end if;

  select o.side into v_voted_side
  from public.votes v
  join public.comparison_options o on o.id = v.option_id
  where v.user_id = v_user_id and v.comparison_id = p_comparison_id;
  if v_voted_side is null then
    raise exception 'Answer the question first.';
  end if;

  v_correct := v_voted_side = v_correct_side;
  v_subject := coalesce(v_subject, p_subject, 'general');

  insert into public.play_answers (user_id, comparison_id, subject, correct)
  values (v_user_id, p_comparison_id, v_subject, v_correct);

  insert into public.play_stats (user_id, subject, correct, total)
  values (v_user_id, v_subject, case when v_correct then 1 else 0 end, 1)
  on conflict (user_id, subject)
  do update set
    correct = public.play_stats.correct + case when v_correct then 1 else 0 end,
    total = public.play_stats.total + 1,
    updated_at = now();

  if v_correct then
    update public.profiles set reputation = reputation + 3 where id = v_user_id;
  end if;

  perform public.bump_play_streak(v_user_id, v_correct);

  select coalesce(sum(correct), 0) into v_total_correct from public.play_stats where user_id = v_user_id;
  if v_total_correct >= 10 then
    insert into public.achievements (user_id, type) values (v_user_id, 'trivia_master') on conflict do nothing;
  end if;

  perform public.bump_streak(v_user_id);
end;
$$;
revoke execute on function public.record_play_answer(uuid, text, boolean) from public, anon;
grant execute on function public.record_play_answer(uuid, text, boolean) to authenticated;

-- play_answers rows are written by record_play_answer only. A direct
-- insert policy let clients log answers with any `correct` they liked.
drop policy if exists "users can insert own play answers" on public.play_answers;

-- ============================================================
-- get_recent_reposts_from_followed(p_user_id): anyone could read anyone
-- else's following-feed. It now answers for the caller only; the
-- parameter stays for compatibility and is ignored.
-- ============================================================
create or replace function public.get_recent_reposts_from_followed(p_user_id uuid, p_limit int default 20)
returns table(comparison_id uuid, reposted_at timestamptz, reposter_username text)
language sql
stable
security definer
set search_path = public
as $$
  select comparison_id, reposted_at, reposter_username
  from (
    select distinct on (r.comparison_id)
      r.comparison_id, r.created_at as reposted_at, p.username as reposter_username
    from public.comparison_reposts r
    join public.follows f on f.followee_id = r.user_id and f.follower_id = auth.uid()
    join public.profiles p on p.id = r.user_id
    join public.comparisons c on c.id = r.comparison_id and c.status = 'active'
    order by r.comparison_id, r.created_at desc
  ) dedup
  order by reposted_at desc
  limit p_limit;
$$;
