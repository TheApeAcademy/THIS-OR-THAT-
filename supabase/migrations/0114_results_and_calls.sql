-- Results and winning (design file: "Results and Winning").
--
-- Your pick is who you are; your call is the game. On a timed poll, right
-- after voting and before seeing the split, a voter can make one optional
-- call: which option will the crowd back? When the poll closes:
--   * a right call    -> 'called'   (streak +1)
--   * a wrong call    -> 'missed'   (streak resets)
--   * no call         -> 'majority' / 'minority' (where you stand, never a loss)
--   * a dead heat     -> 'tie'      (streak unchanged)
--   * the creator     -> 'creator'
-- Each lands as a result_reveals row (drives the full-screen reveal in the
-- app and the wording of the push) plus a notification (drives the push).

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type = any (array[
  'like_comparison','like_card','comment_comparison','comment_card','reply_comment','follow','mention','card_view',
  'debate_result','debate_result_creator','duel_challenge_received','duel_challenge_accepted','duel_challenge_declined',
  'comment_like','debate_verified','content_removed'
]));

create table if not exists public.crowd_calls (
  user_id uuid not null references auth.users(id) on delete cascade,
  comparison_id uuid not null references public.comparisons(id) on delete cascade,
  option_id uuid not null references public.comparison_options(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comparison_id)
);
alter table public.crowd_calls enable row level security;

create policy "read own calls" on public.crowd_calls
  for select to authenticated using (user_id = auth.uid());

-- Only on an open, timed poll you've voted on, for one of its own options.
create policy "call on polls you voted on" on public.crowd_calls
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.comparisons c
      where c.id = comparison_id and c.expires_at is not null and c.expires_at > now()
    )
    and exists (
      select 1 from public.comparison_options o where o.id = option_id and o.comparison_id = crowd_calls.comparison_id
    )
    and exists (
      select 1 from public.votes v where v.user_id = auth.uid() and v.comparison_id = crowd_calls.comparison_id
    )
  );

create table if not exists public.result_reveals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  comparison_id uuid not null references public.comparisons(id) on delete cascade,
  kind text not null check (kind in ('called', 'missed', 'majority', 'minority', 'tie', 'creator')),
  my_option_id uuid,
  called_option_id uuid,
  winner_option_id uuid,
  my_pct int,
  winner_pct int,
  total_votes int not null default 0,
  streak int,
  seen_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, comparison_id)
);
create index if not exists result_reveals_unseen on public.result_reveals (user_id, created_at desc) where seen_at is null;
alter table public.result_reveals enable row level security;

create policy "read own reveals" on public.result_reveals
  for select to authenticated using (user_id = auth.uid());

alter table public.profiles
  add column if not exists call_streak int not null default 0,
  add column if not exists best_call_streak int not null default 0,
  add column if not exists calls_total int not null default 0,
  add column if not exists calls_correct int not null default 0;

create or replace function public.mark_reveals_seen(p_ids uuid[])
returns void language sql security definer set search_path = public as $$
  update public.result_reveals set seen_at = now()
  where user_id = auth.uid() and id = any(p_ids) and seen_at is null;
$$;
revoke all on function public.mark_reveals_seen(uuid[]) from public, anon;
grant execute on function public.mark_reveals_seen(uuid[]) to authenticated;

create or replace function private.settle_comparison(p_id uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_total int;
  v_max int;
  v_winners int;
  v_winner uuid;
  v_tie boolean;
  v_creator uuid;
  r record;
  v_kind text;
  v_streak int;
begin
  select coalesce(sum(vote_count), 0), coalesce(max(vote_count), 0)
    into v_total, v_max
  from public.comparison_options where comparison_id = p_id;

  select count(*) into v_winners
  from public.comparison_options where comparison_id = p_id and vote_count = v_max;
  v_tie := v_total = 0 or v_winners > 1;
  if not v_tie then
    select id into v_winner from public.comparison_options
    where comparison_id = p_id and vote_count = v_max limit 1;
  end if;

  for r in
    select v.user_id, v.option_id, o.vote_count, cc.option_id as called
    from public.votes v
    join public.comparison_options o on o.id = v.option_id
    left join public.crowd_calls cc on cc.user_id = v.user_id and cc.comparison_id = p_id
    where v.comparison_id = p_id
  loop
    v_streak := null;
    if v_tie then
      v_kind := 'tie';
    elsif r.called is not null then
      v_kind := case when r.called = v_winner then 'called' else 'missed' end;
      update public.profiles set
        calls_total = calls_total + 1,
        calls_correct = calls_correct + (v_kind = 'called')::int,
        call_streak = case when v_kind = 'called' then call_streak + 1 else 0 end,
        best_call_streak = greatest(best_call_streak, case when v_kind = 'called' then call_streak + 1 else 0 end)
      where id = r.user_id
      returning call_streak into v_streak;
    else
      v_kind := case when r.option_id = v_winner then 'majority' else 'minority' end;
    end if;

    insert into public.result_reveals (user_id, comparison_id, kind, my_option_id, called_option_id, winner_option_id, my_pct, winner_pct, total_votes, streak)
    values (
      r.user_id, p_id, v_kind, r.option_id, r.called, v_winner,
      case when v_total > 0 then round(r.vote_count * 100.0 / v_total) end,
      case when v_total > 0 then round(v_max * 100.0 / v_total) end,
      v_total, v_streak
    )
    on conflict (user_id, comparison_id) do nothing;
  end loop;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  select distinct v.user_id, null::uuid, 'debate_result', 'comparison', p_id
  from public.votes v where v.comparison_id = p_id;

  -- The creator (also when they posted anonymously), unless they voted on
  -- their own poll, in which case their voter reveal stands.
  select coalesce(c.creator_id, a.user_id) into v_creator
  from public.comparisons c
  left join private.anonymous_authors a on a.comparison_id = c.id
  where c.id = p_id;
  if v_creator is not null and not exists (select 1 from public.votes where user_id = v_creator and comparison_id = p_id) then
    insert into public.result_reveals (user_id, comparison_id, kind, winner_option_id, winner_pct, total_votes)
    values (v_creator, p_id, 'creator', v_winner, case when v_total > 0 then round(v_max * 100.0 / v_total) end, v_total)
    on conflict (user_id, comparison_id) do nothing;
  end if;
  if v_creator is not null then
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
    values (v_creator, null::uuid, 'debate_result_creator', 'comparison', p_id);
  end if;

  -- Group debate records (unchanged from 0066).
  if v_max > 0 then
    update public.groups g set
      debate_wins = debate_wins + (o.vote_count = v_max)::int,
      debate_losses = debate_losses + (o.vote_count <> v_max)::int
    from public.comparison_options o
    where o.comparison_id = p_id and o.group_id = g.id;
  end if;

  update public.comparisons set final_result_notified_at = now() where id = p_id;
end;
$$;

create or replace function public.sweep_expired_comparisons()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  for v_id in
    select c.id from public.comparisons c
    where c.expires_at is not null and c.expires_at <= now() and c.final_result_notified_at is null
    order by c.expires_at
    limit 50
    for update skip locked
  loop
    perform private.settle_comparison(v_id);
  end loop;
end;
$$;

-- Settle on time, not only when someone happens to open Home.
select cron.unschedule('tot-settle') where exists (select 1 from cron.job where jobname = 'tot-settle');
select cron.schedule('tot-settle', '* * * * *', 'select public.sweep_expired_comparisons()');

-- A call only counts if it's made right after voting, before the split is
-- shown - not after looking at the results later.
drop policy "call on polls you voted on" on public.crowd_calls;
create policy "call on polls you voted on" on public.crowd_calls
  for insert to authenticated with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.comparisons c
      where c.id = comparison_id and c.expires_at is not null and c.expires_at > now()
    )
    and exists (
      select 1 from public.comparison_options o where o.id = option_id and o.comparison_id = crowd_calls.comparison_id
    )
    and exists (
      select 1 from public.votes v
      where v.user_id = auth.uid() and v.comparison_id = crowd_calls.comparison_id
        and v.created_at > now() - interval '2 minutes'
    )
  );
