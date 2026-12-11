-- Sports: predictions linked to a real match. Picks lock at kickoff and the
-- result settles itself at full time from a sports data feed (API-Sports,
-- one key for football, basketball, hockey, baseball, rugby, NFL, handball,
-- volleyball). Also "Goal of the match": a clip face-off on a match that
-- just finished.
--
-- Dormant until we pay for the feed: everything sits behind the 'sports'
-- feature flag, which starts at 0%. The sync job only runs while the flag
-- is on for someone, and the edge function does nothing without its key.

insert into public.feature_flags (key, enabled_pct, description) values
  ('sports', 0, 'Match-linked predictions and Goal of the match. Needs SPORTS_API_KEY on the sports-sync function.')
on conflict (key) do nothing;

-- Flag check for the signed-in user: listed by id, or inside the rollout %.
create or replace function public.feature_on(p_key text)
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((
    select auth.uid() = any(f.enabled_for)
        or f.enabled_pct >= 100
        or (auth.uid() is not null and abs(hashtext(auth.uid()::text || f.key)) % 100 < f.enabled_pct)
    from public.feature_flags f where f.key = p_key
  ), false)
$$;
grant execute on function public.feature_on(text) to anon, authenticated;

create table if not exists public.sports_matches (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'api-sports',
  provider_ref text not null,
  sport text not null,
  league text,
  country text,
  home_name text not null,
  away_name text not null,
  home_logo text,
  away_logo text,
  kickoff_at timestamptz not null,
  status text not null default 'scheduled' check (status in ('scheduled','live','finished','void')),
  home_score int,
  away_score int,
  winner text check (winner in ('home','away','draw')),
  has_draw boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (provider, sport, provider_ref)
);
create index if not exists sports_matches_kickoff on public.sports_matches (kickoff_at);
create index if not exists sports_matches_names on public.sports_matches using gin ((home_name || ' ' || away_name) gin_trgm_ops);

alter table public.sports_matches enable row level security;
create policy "matches are public" on public.sports_matches for select using (true);
-- Written only by the sync function (service role).

alter table public.comparisons add column if not exists match_id uuid references public.sports_matches(id) on delete set null;
create index if not exists comparisons_match on public.comparisons (match_id) where match_id is not null;
alter table public.comparison_options add column if not exists match_outcome text check (match_outcome in ('home','away','draw'));

-- Keep match links honest: only with the flag on, picks lock at kickoff,
-- and an option tagged home/away/draw must actually be that team. A post
-- can't be re-pointed at another match later.
create or replace function private.check_match_link()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m record;
begin
  if tg_op = 'UPDATE' then
    if new.match_id is not null and new.match_id is distinct from old.match_id and coalesce(auth.role(), '') <> 'service_role' then
      raise exception 'A post can''t be linked to a different match';
    end if;
    return new;
  end if;
  if new.match_id is null then return new; end if;
  if not public.feature_on('sports') and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Sports isn''t switched on yet';
  end if;
  select * into m from public.sports_matches where id = new.match_id;
  if m.id is null then raise exception 'Unknown match'; end if;
  if new.post_type = 'prediction' then
    if m.status <> 'scheduled' or m.kickoff_at < now() + interval '10 minutes' then
      raise exception 'Picks on this match have already closed';
    end if;
    if new.expires_at is distinct from m.kickoff_at then
      raise exception 'Picks lock at kickoff';
    end if;
  elsif m.status <> 'finished' or m.kickoff_at < now() - interval '7 days' then
    raise exception 'Goal of the match is for games that finished this week';
  end if;
  return new;
end;
$$;
drop trigger if exists comparisons_match_link on public.comparisons;
create trigger comparisons_match_link before insert or update of match_id on public.comparisons
  for each row execute function private.check_match_link();

create or replace function private.check_match_outcome()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  m record;
begin
  if new.match_outcome is null then return new; end if;
  select s.* into m from public.comparisons c join public.sports_matches s on s.id = c.match_id
  where c.id = new.comparison_id and c.post_type = 'prediction';
  if m.id is null then raise exception 'Only match predictions have match outcomes'; end if;
  if (new.match_outcome = 'home' and new.label <> left(m.home_name, 60))
     or (new.match_outcome = 'away' and new.label <> left(m.away_name, 60))
     or (new.match_outcome = 'draw' and (new.label <> 'Draw' or not m.has_draw)) then
    raise exception 'That option doesn''t match the fixture';
  end if;
  return new;
end;
$$;
drop trigger if exists options_match_outcome on public.comparison_options;
create trigger options_match_outcome before insert or update of match_outcome, label on public.comparison_options
  for each row execute function private.check_match_outcome();

-- Match search for Create: typed team names or the words in a pasted link
-- ("bbc.co.uk/sport/football/live/arsenal-v-chelsea" -> "arsenal chelsea").
create or replace function public.search_sports_matches(p_q text, p_mode text default 'upcoming', p_limit int default 12)
returns setof public.sports_matches
language sql stable security definer set search_path = public, extensions as $$
  select m.* from public.sports_matches m
  where public.feature_on('sports')
    and case when p_mode = 'recent'
          then m.status = 'finished' and m.kickoff_at > now() - interval '7 days'
          else m.status = 'scheduled' and m.kickoff_at > now() + interval '10 minutes' and m.kickoff_at < now() + interval '30 days' end
    and (coalesce(trim(p_q), '') = '' or word_similarity(lower(p_q), lower(m.home_name || ' ' || m.away_name)) > 0.3
         or lower(m.home_name || ' ' || m.away_name) like '%' || lower(trim(p_q)) || '%')
  order by
    case when coalesce(trim(p_q), '') = '' then 0 else word_similarity(lower(p_q), lower(m.home_name || ' ' || m.away_name)) end desc,
    case when p_mode = 'recent' then -extract(epoch from m.kickoff_at) else extract(epoch from m.kickoff_at) end
  limit least(greatest(p_limit, 1), 30)
$$;
grant execute on function public.search_sports_matches(text, text, int) to authenticated;

-- settle_prediction's body, callable by the system as well as the creator.
create or replace function private.settle_prediction_core(p_id uuid, p_option_id uuid, p_actor uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_total int;
  v_res_count int := 0;
  v_side text;
  r record;
  v_correct boolean;
  v_points int;
  v_streak int;
begin
  select coalesce(sum(vote_count), 0) into v_total from public.comparison_options where comparison_id = p_id;

  if p_option_id is null then
    update public.comparisons set settled_at = now(), result_void = true where id = p_id;
    insert into public.result_reveals (user_id, comparison_id, kind, my_option_id, total_votes)
    select v.user_id, p_id, 'void', v.option_id, v_total from public.votes v where v.comparison_id = p_id
    on conflict (user_id, comparison_id) do nothing;
  else
    select side, vote_count into v_side, v_res_count from public.comparison_options where id = p_option_id and comparison_id = p_id;
    if v_side is null then raise exception 'That option is not on this prediction'; end if;
    update public.comparisons set settled_at = now(), correct_side = v_side where id = p_id;

    for r in
      select v.user_id, v.option_id, o.vote_count from public.votes v
      join public.comparison_options o on o.id = v.option_id
      where v.comparison_id = p_id
    loop
      v_correct := r.option_id = p_option_id;
      v_points := case when v_correct then 100 + round(100 * (1 - v_res_count::numeric / greatest(v_total, 1)))::int else 0 end;
      update public.profiles set
        predict_total = predict_total + 1,
        predict_correct = predict_correct + v_correct::int,
        predict_points = predict_points + v_points,
        predict_streak = case when v_correct then predict_streak + 1 else 0 end,
        predict_best_streak = greatest(predict_best_streak, case when v_correct then predict_streak + 1 else 0 end)
      where id = r.user_id
      returning predict_streak into v_streak;

      insert into public.result_reveals (user_id, comparison_id, kind, my_option_id, called_option_id, winner_option_id, my_pct, winner_pct, total_votes, streak, points)
      values (
        r.user_id, p_id, case when v_correct then 'predicted' else 'mispredicted' end, r.option_id, r.option_id, p_option_id,
        case when v_total > 0 then round(r.vote_count * 100.0 / v_total) end,
        case when v_total > 0 then round(v_res_count * 100.0 / v_total) end,
        v_total, v_streak, v_points
      )
      on conflict (user_id, comparison_id) do nothing;
    end loop;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  select distinct v.user_id, null::uuid, 'debate_result', 'comparison', p_id
  from public.votes v where v.comparison_id = p_id and v.user_id is distinct from p_actor;
end;
$$;
revoke all on function private.settle_prediction_core(uuid, uuid, uuid) from public, anon, authenticated;

-- The creator settles by hand, except on a match prediction: that one
-- settles itself, and the creator only gets to step in if the feed still
-- has no result a day after kickoff.
create or replace function public.settle_prediction(p_id uuid, p_option_id uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  c record;
begin
  select id, post_type, expires_at, settled_at, match_id into c from public.comparisons where id = p_id for update;
  if c.id is null or c.post_type <> 'prediction' then raise exception 'Not a prediction'; end if;
  if private.comparison_author(p_id) is distinct from auth.uid() then raise exception 'Only the creator can settle this'; end if;
  if c.expires_at is null or c.expires_at > now() then raise exception 'Picks are still open'; end if;
  if c.settled_at is not null then raise exception 'Already settled'; end if;
  if c.match_id is not null and c.expires_at > now() - interval '24 hours' then
    raise exception 'This one settles itself at full time';
  end if;
  perform private.settle_prediction_core(p_id, p_option_id, auth.uid());
end;
$$;
revoke all on function public.settle_prediction(uuid, uuid) from public, anon;
grant execute on function public.settle_prediction(uuid, uuid) to authenticated;

-- Settle every match prediction whose game has a final result.
create or replace function private.sports_settle_due()
returns void language plpgsql security definer set search_path = public, private as $$
declare
  r record;
  v_option uuid;
begin
  for r in
    select c.id, m.status, m.winner from public.comparisons c
    join public.sports_matches m on m.id = c.match_id
    where c.post_type = 'prediction' and c.settled_at is null and c.expires_at <= now()
      and m.status in ('finished', 'void')
    limit 50
    for update of c skip locked
  loop
    v_option := null;
    if r.status = 'finished' then
      select o.id into v_option from public.comparison_options o where o.comparison_id = r.id and o.match_outcome = r.winner;
    end if;
    -- Called off, or a draw nobody could pick: void, nobody loses a streak.
    perform private.settle_prediction_core(r.id, v_option, null);
  end loop;
end;
$$;
revoke all on function private.sports_settle_due() from public, anon, authenticated;

create or replace function public.sweep_expired_comparisons()
returns void language plpgsql security definer set search_path to 'public' as $function$
declare
  v_id uuid;
  v_type text;
  v_match uuid;
  v_creator uuid;
begin
  perform private.open_due_scheduled();

  for v_id, v_type, v_match in
    select c.id, c.post_type, c.match_id from public.comparisons c
    where c.expires_at is not null and c.expires_at <= now() and c.final_result_notified_at is null
      and c.status <> 'scheduled'
    order by c.expires_at
    limit 50
    for update skip locked
  loop
    if v_type = 'prediction' then
      -- Match predictions settle themselves; don't ask the creator.
      if v_match is null then
        v_creator := private.comparison_author(v_id);
        if v_creator is not null then
          insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
          values (v_creator, null::uuid, 'prediction_settle', 'comparison', v_id);
        end if;
      end if;
      update public.comparisons set final_result_notified_at = now() where id = v_id;
    else
      perform private.settle_comparison(v_id);
    end if;
  end loop;
  perform private.advance_brackets();
  perform private.sports_settle_due();
end;
$function$;

-- Sync job: fixtures for the next week every 6 hours, results every 10
-- minutes while a linked prediction is waiting. Only while the flag is on.
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then return; end if;
  if to_regclass('private.push_config') is null then return; end if;
  perform cron.unschedule(jobid) from cron.job where jobname in ('tot-sports-fixtures', 'tot-sports-results');
  perform cron.schedule('tot-sports-fixtures', '23 */6 * * *', $job$
    select net.http_post(
      url := regexp_replace(c.moderate_url, 'moderate-text$', 'sports-sync'),
      body := '{"mode":"fixtures"}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      timeout_milliseconds := 120000)
    from private.push_config c
    where exists (select 1 from public.feature_flags f where f.key = 'sports' and (f.enabled_pct > 0 or cardinality(f.enabled_for) > 0))
  $job$);
  perform cron.schedule('tot-sports-results', '*/10 * * * *', $job$
    select net.http_post(
      url := regexp_replace(c.moderate_url, 'moderate-text$', 'sports-sync'),
      body := '{"mode":"results"}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      timeout_milliseconds := 120000)
    from private.push_config c
    where exists (select 1 from public.feature_flags f where f.key = 'sports' and (f.enabled_pct > 0 or cardinality(f.enabled_for) > 0))
      and exists (
        select 1 from public.comparisons p join public.sports_matches m on m.id = p.match_id
        where p.settled_at is null and p.post_type = 'prediction' and m.kickoff_at < now() and m.status in ('scheduled', 'live'))
  $job$);
end $$;
