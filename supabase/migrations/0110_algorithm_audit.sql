-- Algorithm audit fixes.
--
-- get_feed_order (For You)
--  * Privacy: p_user_id was trusted as given, so anyone could pass someone
--    else's id and infer which debates they'd voted on (voted ones drop out
--    of the feed) - including private votes. Now only your own id counts;
--    anything else is treated as logged-out.
--  * Uses heat (last-7-days engagement incl. likes/reposts, decayed) and
--    trending/verified status, which it ignored. The old all-time
--    votes/age term stays at half weight for evergreen debates.
--  * Your own debates no longer show up in your For You.
--
-- get_trending_comparisons (Trending tab, Search)
--  * Ranked by the real trending flag + heat first; hides closed debates
--    and creators you've blocked or muted.
--
-- get_play_queue
--  * Quiz mode only serves questions that have a right answer (a trivia
--    post without one made the reveal break). Skips your own posts.
--
-- get_onboarding_deck
--  * Was purely random. Now prefers curated onboarding cards, then debates
--    with photos on both sides, then popular ones - first impressions
--    matter. Leaves out quiz questions (onboarding is about taste).

drop function if exists private.feed_order_for(uuid, int);

create or replace function public.get_feed_order(p_user_id uuid default null, p_limit int default 30)
returns table(comparison_id uuid)
language plpgsql
stable
set search_path = public
as $fn$
declare
  -- Only your own id personalises; anyone else's is treated as logged-out.
  v_uid uuid := case when p_user_id is not null and p_user_id = auth.uid() then p_user_id end;
begin
  return query
  with weights as (
    select
      cat.id as category_id,
      greatest(
        coalesce((pd.breakdown -> cat.slug ->> 'pct')::numeric, 0),
        8
      ) * (1 + coalesce(cfp.weight, 0) * 0.5) as weight
    from public.categories cat
    left join public.preference_dna pd
      on pd.user_id = v_uid
      and coalesce(
        (select data_consent from public.profiles where id = v_uid),
        'personalized'
      ) in ('personalized', 'advertising')
    left join public.category_feed_prefs cfp on cfp.user_id = v_uid and cfp.category_id = cat.id
  ),
  candidates as (
    select c.id, c.category_id, c.creator_id, c.vote_count, c.comment_count, c.created_at,
           c.heat, c.trending_since, c.verified_at
    from public.comparisons c
    where c.status = 'active'
      and (c.expires_at is null or c.expires_at > now())
      and (v_uid is null or c.creator_id is distinct from v_uid)
      and (v_uid is null or not exists (
        select 1 from public.votes v where v.user_id = v_uid and v.comparison_id = c.id
      ))
      and (v_uid is null or not exists (
        select 1 from public.feed_dismissals d where d.user_id = v_uid and d.comparison_id = c.id
      ))
      and (v_uid is null or c.creator_id is null or not public.is_blocked(v_uid, c.creator_id))
      and (v_uid is null or c.creator_id is null or not exists (
        select 1 from public.mutes m where m.muter_id = v_uid and m.muted_id = c.creator_id
      ))
      and (c.creator_id is null or not exists (
        select 1 from public.profiles p where p.id = c.creator_id and p.deactivated_at is not null
      ))
  )
  select id from (
    select
      cand.id,
      row_number() over (
        partition by cand.category_id
        order by (
          -- freshness: full strength for the first day, then decays over ~2 weeks
          exp(-greatest(extract(epoch from (now() - cand.created_at)) / 86400.0 - 1, 0) / 14.0)
          -- live heat: what people are engaging with right now
          + ln(1 + greatest(cand.heat, 0)) / 3.0
          + case when cand.trending_since is not null then 0.6 else 0 end
          + case when cand.verified_at is not null then 0.3 else 0 end
          -- evergreen: all-time engagement relative to age
          + 0.5 * ln(1 + cand.vote_count + cand.comment_count * 3) / (1 + extract(epoch from (now() - cand.created_at)) / 86400.0)
          -- social affinity: comparisons from people this user follows
          + case when flw.followee_id is not null then 1.2 else 0 end
          + random() * 0.5
        ) desc
      ) / (w.weight * (0.7 + random() * 0.6)) as rank_key,
      random() as tiebreak
    from candidates cand
    join weights w on w.category_id = cand.category_id
    left join public.follows flw on flw.follower_id = v_uid and flw.followee_id = cand.creator_id
  ) ranked
  order by rank_key, tiebreak
  limit least(greatest(p_limit, 1), 100);
end;
$fn$;

create or replace function public.get_trending_comparisons(p_category_id uuid default null, p_limit int default 15)
returns table(comparison_id uuid)
language sql
stable
set search_path = public
as $$
  select c.id
  from public.comparisons c
  where c.status = 'active'
    and (c.expires_at is null or c.expires_at > now())
    and (p_category_id is null or c.category_id = p_category_id)
    and (c.creator_id is null or not exists (
      select 1 from public.profiles p where p.id = c.creator_id and p.deactivated_at is not null
    ))
    and (auth.uid() is null or c.creator_id is null or not public.is_blocked(auth.uid(), c.creator_id))
    and (auth.uid() is null or c.creator_id is null or not exists (
      select 1 from public.mutes m where m.muter_id = auth.uid() and m.muted_id = c.creator_id
    ))
  order by
    (c.trending_since is not null) desc,
    c.heat desc,
    exp(-greatest(extract(epoch from (now() - c.created_at)) / 86400.0 - 1, 0) / 14.0)
      + ln(1 + c.vote_count + c.comment_count * 3) / (1 + extract(epoch from (now() - c.created_at)) / 86400.0) desc
  limit least(greatest(p_limit, 1), 100);
$$;

create or replace function public.get_play_queue(p_mode text, p_subject text default null, p_limit int default 20)
returns table(comparison_id uuid)
language sql
stable
security invoker
set search_path = public
as $$
  select c.id
  from public.comparisons c
  join public.categories cat on cat.id = c.category_id
  where c.status = 'active'
    and (c.expires_at is null or c.expires_at > now())
    and case when p_mode = 'classic' then cat.slug <> 'trivia'
             else cat.slug = 'trivia' and c.correct_side is not null
                  and (p_subject is null or c.subject = p_subject) end
    and (auth.uid() is null or c.creator_id is distinct from auth.uid())
    and (auth.uid() is null or not exists (
      select 1 from public.votes v where v.user_id = auth.uid() and v.comparison_id = c.id
    ))
  order by random()
  limit least(greatest(p_limit, 1), 50);
$$;

create or replace function public.get_onboarding_deck(p_category_ids uuid[], p_per_category int default 2)
returns table(comparison_id uuid)
language sql
stable
security invoker
set search_path = public
as $$
  select id from (
    select c.id,
           row_number() over (
             partition by c.category_id
             order by c.is_onboarding desc,
                      -- both sides have a photo
                      (select bool_and(o.image_url is not null and o.image_url not ilike '%loremflickr.com%')
                         from public.comparison_options o where o.comparison_id = c.id) desc nulls last,
                      ln(1 + c.vote_count + c.heat) + random() * 1.5 desc
           ) as rn
    from public.comparisons c
    where c.status = 'active'
      and c.visibility = 'public'
      and c.correct_side is null
      and c.category_id = any(p_category_ids[1:30])
      and (c.expires_at is null or c.expires_at > now())
      and (select count(*) from public.comparison_options o where o.comparison_id = c.id) = 2
  ) ranked
  where rn <= least(greatest(p_per_category, 1), 5);
$$;
