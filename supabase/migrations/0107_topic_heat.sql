-- Topics, angles, heat, Trending and Verified.
--
-- 1. Every debate gets a topic_key built from its options ("messi | ronaldo"),
--    so "Ronaldo vs Messi" and "Messi or Ronaldo?" are the same topic. While a
--    public, open debate on a topic exists, an identical new one is refused;
--    people vote on it, repost it, or add an ANGLE ("career goals only"),
--    which is its own poll linked to the original (parent_id). One angle per
--    wording per topic.
-- 2. Heat = recent activity with a 3-day half-life-ish decay (votes 1,
--    likes 1, comments 3, reposts 4). An angle's heat also counts toward its
--    original, so the family grows the topic instead of splitting it.
-- 3. Trending (hourly): the hottest debates right now.
-- 4. Verified (weekly): a topic earns it by staying in the top 2% for 3 of
--    the last 4 weeks, and loses it after 8 straight weeks outside the top
--    10%. Replaces the one-shot 250 votes / 10 comments rule (0098).
--    Losing it is silent; earning it notifies the author.

alter table public.comparisons add column if not exists topic_key text;
alter table public.comparisons add column if not exists angle text
  check (angle is null or char_length(btrim(angle)) between 2 and 60);
alter table public.comparisons add column if not exists angle_key text not null default '';
alter table public.comparisons add column if not exists parent_id uuid references public.comparisons(id) on delete set null;
alter table public.comparisons add column if not exists heat real not null default 0;
alter table public.comparisons add column if not exists trending_since timestamptz;

create index if not exists comparisons_topic_idx on public.comparisons (topic_key, angle_key) where status = 'active';
create index if not exists comparisons_parent_idx on public.comparisons (parent_id) where parent_id is not null;
create index if not exists comparisons_heat_idx on public.comparisons (heat desc) where heat > 0;
create index if not exists votes_recent_idx on public.votes (created_at);

-- ------------------------------------------------------------------
-- Topic keys
-- ------------------------------------------------------------------
create or replace function public.normalize_topic_text(p text)
returns text
language sql
immutable
as $$
  select nullif(regexp_replace(
    btrim(regexp_replace(lower(coalesce(p, '')), '[^[:alnum:]]+', ' ', 'g')),
    '^(the|a|an) ', ''), '');
$$;

create or replace function public.topic_key_for(p_labels text[], p_prompt text default null, p_post_type text default null)
returns text
language sql
immutable
as $$
  select case
    when p_post_type = 'hot_take' then 'take: ' || public.normalize_topic_text(p_prompt)
    else (
      select case when count(*) >= 2 then string_agg(k, ' | ' order by k) end
      from (select distinct public.normalize_topic_text(l) k from unnest(p_labels) l) x
      where k is not null
    )
  end;
$$;

create or replace function private.refresh_topic_key()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid := coalesce(new.comparison_id, old.comparison_id);
begin
  update public.comparisons c
     set topic_key = public.topic_key_for(
       (select array_agg(o.label) from public.comparison_options o where o.comparison_id = v_id),
       c.prompt, c.post_type)
   where c.id = v_id;
  return null;
end;
$$;

drop trigger if exists refresh_topic_key on public.comparison_options;
create trigger refresh_topic_key
  after insert or update of label or delete on public.comparison_options
  for each row execute function private.refresh_topic_key();

-- Backfill.
update public.comparisons c
   set topic_key = public.topic_key_for(
     (select array_agg(o.label) from public.comparison_options o where o.comparison_id = c.id),
     c.prompt, c.post_type);

-- Is this topic (or this exact angle of it) already being debated?
-- Returns the debate in the way, plus the original to hang an angle off.
create or replace function public.find_topic_conflict(
  p_labels text[], p_prompt text default null, p_post_type text default null, p_angle text default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_key text := public.topic_key_for(p_labels, p_prompt, p_post_type);
  v_angle_key text := coalesce(public.normalize_topic_text(p_angle), '');
  v_root public.comparisons;
  v_hit public.comparisons;
begin
  if v_key is null then
    return jsonb_build_object('conflict', null, 'root_id', null);
  end if;

  -- The original of this topic: the oldest open public debate with no angle.
  select * into v_root from public.comparisons c
   where c.topic_key = v_key and c.angle_key = '' and c.status = 'active' and c.visibility = 'public'
     and (c.expires_at is null or c.expires_at > now())
   order by c.verified_at is null, c.created_at
   limit 1;

  select * into v_hit from public.comparisons c
   where c.topic_key = v_key and c.angle_key = v_angle_key and c.status = 'active' and c.visibility = 'public'
     and (c.expires_at is null or c.expires_at > now())
   order by c.verified_at is null, c.created_at
   limit 1;

  return jsonb_build_object(
    'root_id', v_root.id,
    'conflict', case when v_hit.id is null then null else jsonb_build_object(
      'id', v_hit.id,
      'prompt', v_hit.prompt,
      'angle', v_hit.angle,
      'verified', v_hit.verified_at is not null,
      'trending', v_hit.trending_since is not null,
      'votes', v_hit.vote_count
    ) end
  );
end;
$$;
revoke execute on function public.find_topic_conflict(text[], text, text, text) from public, anon;
grant execute on function public.find_topic_conflict(text[], text, text, text) to authenticated;

-- ------------------------------------------------------------------
-- Column guard, extended: clients can set angle/parent on insert (the
-- server checks them), never heat/trending/verified/topic_key.
-- ------------------------------------------------------------------
create or replace function private.guard_comparison_columns()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_client boolean := current_user in ('authenticated', 'anon');
  v_admin boolean := v_client and public.current_user_is_admin();
begin
  new.angle := nullif(btrim(coalesce(new.angle, '')), '');
  new.angle_key := coalesce(public.normalize_topic_text(new.angle), '');

  if not v_client or v_admin then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.vote_count := 0;
    new.comment_count := 0;
    new.view_count := 0;
    new.like_count := 0;
    new.repost_count := 0;
    new.is_sponsored := false;
    new.sponsor_label := null;
    new.verified_at := null;
    new.final_result_notified_at := null;
    new.ai_opinion := null;
    new.ai_opinion_generated_at := null;
    new.is_onboarding := false;
    new.created_at := now();
    new.heat := 0;
    new.trending_since := null;
    new.topic_key := null;
    -- An angle has to hang off a real original.
    if new.parent_id is not null and not exists (
      select 1 from public.comparisons p where p.id = new.parent_id and p.status = 'active' and p.parent_id is null
    ) then
      new.parent_id := null;
    end if;
    if new.parent_id is null then
      new.angle := null;
      new.angle_key := '';
    end if;
    return new;
  end if;

  new.vote_count := old.vote_count;
  new.comment_count := old.comment_count;
  new.view_count := old.view_count;
  new.like_count := old.like_count;
  new.repost_count := old.repost_count;
  new.is_sponsored := old.is_sponsored;
  new.sponsor_label := old.sponsor_label;
  new.created_at := old.created_at;
  new.is_onboarding := old.is_onboarding;
  new.final_result_notified_at := old.final_result_notified_at;
  new.prompt := old.prompt;
  new.post_type := old.post_type;
  new.correct_side := old.correct_side;
  new.rematch_of_id := old.rematch_of_id;
  new.verified_at := old.verified_at;
  new.heat := old.heat;
  new.trending_since := old.trending_since;
  new.topic_key := old.topic_key;
  new.angle := old.angle;
  new.angle_key := old.angle_key;
  new.parent_id := old.parent_id;
  return new;
end;
$$;

-- The one-shot 250/10 rule is replaced by the weekly heat check below.
drop trigger if exists auto_verify_comparison on public.comparisons;

-- ------------------------------------------------------------------
-- Heat + Trending (hourly)
-- ------------------------------------------------------------------
create or replace function private.recompute_heat()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pool int;
  v_top int;
begin
  drop table if exists _own, _heat, _trend;
  create temp table _own on commit drop as
  select comparison_id, sum(w * exp(-extract(epoch from now() - created_at) / (72 * 3600.0)))::real h
  from (
    select comparison_id, created_at, 1.0 w from public.votes where created_at > now() - interval '7 days'
    union all
    select comparison_id, created_at, 1.0 from public.comparison_likes where created_at > now() - interval '7 days'
    union all
    select comparison_id, created_at, 3.0 from public.comments where created_at > now() - interval '7 days' and status = 'active'
    union all
    select comparison_id, created_at, 4.0 from public.comparison_reposts where created_at > now() - interval '7 days'
  ) ev
  group by comparison_id;

  -- Own heat plus every angle's heat for originals.
  create temp table _heat on commit drop as
  select c.id, (coalesce(o.h, 0) + coalesce((
    select sum(oc.h) from public.comparisons ch join _own oc on oc.comparison_id = ch.id where ch.parent_id = c.id
  ), 0))::real h
  from public.comparisons c
  left join _own o on o.comparison_id = c.id
  where c.status = 'active' and (o.h is not null or c.heat > 0 or c.trending_since is not null
    or exists (select 1 from public.comparisons ch join _own oc on oc.comparison_id = ch.id where ch.parent_id = c.id));

  update public.comparisons c set heat = round(t.h::numeric, 2)::real
    from _heat t where t.id = c.id and c.heat is distinct from round(t.h::numeric, 2)::real;

  -- Trending: the top 2% of debates with any heat (at least 3, at most 50),
  -- and hot enough to mean it.
  select count(*) into v_pool from public.comparisons where status = 'active' and heat > 0;
  v_top := least(50, greatest(3, ceil(v_pool * 0.02)::int));

  create temp table _trend on commit drop as
  select id from (
    select id, row_number() over (order by heat desc) rn
    from public.comparisons
    where status = 'active' and visibility = 'public' and heat >= 15
      and (expires_at is null or expires_at > now())
  ) r
  where rn <= v_top;

  update public.comparisons set trending_since = now()
   where id in (select id from _trend) and trending_since is null;
  update public.comparisons set trending_since = null
   where trending_since is not null and id not in (select id from _trend);
end;
$$;
revoke execute on function private.recompute_heat() from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Verified (weekly)
-- ------------------------------------------------------------------
create table if not exists private.topic_heat_weekly (
  comparison_id uuid not null references public.comparisons(id) on delete cascade,
  week date not null,
  heat real not null,
  pct real not null,
  primary key (comparison_id, week)
);
revoke all on private.topic_heat_weekly from public, anon, authenticated;

create or replace function private.weekly_verify()
returns void
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_week date := date_trunc('week', now())::date;
  r record;
  v_author uuid;
begin
  -- Undecayed weekly activity per original, angles rolled in.
  insert into private.topic_heat_weekly (comparison_id, week, heat, pct)
  select id, v_week, h, percent_rank() over (order by h)
  from (
    select coalesce(c.parent_id, c.id) id, sum(ev.w)::real h
    from (
      select comparison_id, 1.0 w from public.votes where created_at > now() - interval '7 days'
      union all select comparison_id, 1.0 from public.comparison_likes where created_at > now() - interval '7 days'
      union all select comparison_id, 3.0 from public.comments where created_at > now() - interval '7 days' and status = 'active'
      union all select comparison_id, 4.0 from public.comparison_reposts where created_at > now() - interval '7 days'
    ) ev
    join public.comparisons c on c.id = ev.comparison_id and c.status = 'active' and c.visibility = 'public'
    group by 1
  ) t
  on conflict (comparison_id, week) do update set heat = excluded.heat, pct = excluded.pct;

  -- Earn it: top 2% (and real volume) in 3 of the last 4 weeks.
  for r in
    select c.id, c.creator_id
    from public.comparisons c
    where c.verified_at is null and c.parent_id is null and c.status = 'active' and c.visibility = 'public'
      and (select count(*) from private.topic_heat_weekly w
            where w.comparison_id = c.id and w.week > v_week - 28 and w.pct >= 0.98 and w.heat >= 100) >= 3
  loop
    update public.comparisons set verified_at = now() where id = r.id;
    v_author := coalesce(r.creator_id, (select user_id from private.anonymous_authors where comparison_id = r.id));
    if v_author is not null then
      insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
      values (v_author, null, 'debate_verified', 'comparison', r.id);
    end if;
  end loop;

  -- Lose it quietly: 8 straight weeks (after verification) outside the top 10%.
  update public.comparisons c set verified_at = null
   where c.verified_at is not null
     and c.verified_at < now() - interval '8 weeks'
     and not exists (
       select 1 from private.topic_heat_weekly w
        where w.comparison_id = c.id and w.week > v_week - 56 and w.pct >= 0.90 and w.heat >= 20
     );
end;
$$;
revoke execute on function private.weekly_verify() from public, anon, authenticated;

-- ------------------------------------------------------------------
-- Schedule (pg_cron, where available - the local test DB doesn't have it)
-- ------------------------------------------------------------------
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.unschedule(jobid) from cron.job where jobname in ('tot-heat', 'tot-verify');
    perform cron.schedule('tot-heat', '7 * * * *', 'select private.recompute_heat()');
    perform cron.schedule('tot-verify', '17 0 * * 1', 'select private.weekly_verify()');
  end if;
end $$;
