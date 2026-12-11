-- Feed v2 read public.comments directly, but comments are not readable by
-- signed-in or anonymous roles (author ids stay private), so the whole
-- query failed and For You came back empty. The comment signal now comes
-- from a definer helper that returns only the caller's own comments.

create or replace function public.my_recent_comment_activity()
returns table(comparison_id uuid, created_at timestamptz)
language sql
stable
security definer
set search_path to 'public'
as $$
  select c.comparison_id, c.created_at
  from public.comments c
  where auth.uid() is not null
    and c.user_id = auth.uid()
    and c.created_at > now() - interval '90 days'
$$;

-- Signed-out callers get an empty result (auth.uid() is null), but they
-- need execute too: get_feed_order references it for everyone.
revoke all on function public.my_recent_comment_activity() from public;
grant execute on function public.my_recent_comment_activity() to anon, authenticated;

create or replace function public.get_feed_order(
  p_user_id uuid default null,
  p_limit integer default 30,
  p_exclude uuid[] default '{}'
)
returns table(comparison_id uuid)
language plpgsql
stable
set search_path to 'public'
as $function$
declare
  v_uid uuid := case when p_user_id is not null and p_user_id = auth.uid() then p_user_id end;
  v_personal boolean := v_uid is not null and coalesce(
    (select data_consent from public.profiles where id = v_uid), 'personalized'
  ) in ('personalized', 'advertising');
begin
  return query
  with
  my_votes as (
    select v.comparison_id, v.option_id, v.created_at
    from public.votes v
    where v_personal and v.user_id = v_uid
    order by v.created_at desc
    limit 300
  ),
  events as (
    select mv.comparison_id, 1.0 * exp(-extract(epoch from now() - mv.created_at) / 86400.0 / 30) as w from my_votes mv
    union all
    select l.comparison_id, 2.0 * exp(-extract(epoch from now() - l.created_at) / 86400.0 / 30)
    from public.comparison_likes l where v_personal and l.user_id = v_uid and l.created_at > now() - interval '90 days'
    union all
    select cm.comparison_id, 3.0 * exp(-extract(epoch from now() - cm.created_at) / 86400.0 / 30)
    from public.my_recent_comment_activity() cm where v_personal
    union all
    select d.comparison_id, -3.0 from public.feed_dismissals d where v_personal and d.user_id = v_uid
  ),
  cat_raw as (
    select c.category_id, sum(e.w) as s
    from events e join public.comparisons c on c.id = e.comparison_id
    where c.category_id is not null
    group by c.category_id
  ),
  cat_aff as (
    select category_id, s / nullif(max(abs(s)) over (), 0) as aff from cat_raw
  ),
  tag_aff as (
    select ch.hashtag_id, sum(e.w) as s
    from events e join public.comparison_hashtags ch on ch.comparison_id = e.comparison_id
    group by ch.hashtag_id
    having sum(e.w) > 0
  ),
  peers as (
    select v2.user_id, count(*) as overlap
    from my_votes mv
    join public.votes v2 on v2.option_id = mv.option_id and v2.user_id <> v_uid
    group by v2.user_id
    having count(*) >= 3
    order by count(*) desc
    limit 50
  ),
  peer_pick as (
    select v.comparison_id, sum(ln(1 + p.overlap)) as s
    from peers p
    join public.votes v on v.user_id = p.user_id and v.created_at > now() - interval '30 days'
    group by v.comparison_id
  ),
  weights as (
    select
      cat.id as category_id,
      greatest(
        greatest(coalesce((pd.breakdown -> cat.slug ->> 'pct')::numeric, 0), 8)
          * (1 + coalesce(cfp.weight, 0) * 0.5)
          * (1 + 0.8 * coalesce(ca.aff, 0)),
        2
      ) as weight
    from public.categories cat
    left join public.preference_dna pd on v_personal and pd.user_id = v_uid
    left join public.category_feed_prefs cfp on cfp.user_id = v_uid and cfp.category_id = cat.id
    left join cat_aff ca on ca.category_id = cat.id
  ),
  candidates as (
    select c.id, c.category_id, c.creator_id, c.vote_count, c.comment_count, c.created_at,
           c.heat, c.trending_since, c.verified_at,
           coalesce(pr.is_seed_account, false) as house
    from public.comparisons c
    left join public.profiles pr on pr.id = c.creator_id
    where c.status = 'active'
      and (c.expires_at is null or c.expires_at > now())
      and not (c.id = any(coalesce(p_exclude, '{}')))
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
      and (pr.id is null or pr.deactivated_at is null)
  ),
  scored as (
    select
      cand.*,
      exp(-greatest(extract(epoch from (now() - cand.created_at)) / 86400.0 - 1, 0) / 14.0)
        + ln(1 + greatest(cand.heat, 0)) / 3.0
        + case when cand.trending_since is not null then 0.6 else 0 end
        + case when cand.verified_at is not null then 0.3 else 0 end
        + 0.5 * ln(1 + cand.vote_count + cand.comment_count * 3) / (1 + extract(epoch from (now() - cand.created_at)) / 86400.0)
        + case when flw.followee_id is not null then 1.2 else 0 end
        + 0.6 * ln(1 + coalesce((
            select sum(ta.s) from public.comparison_hashtags ch join tag_aff ta on ta.hashtag_id = ch.hashtag_id
            where ch.comparison_id = cand.id
          ), 0))
        + 0.8 * ln(1 + coalesce(pp.s, 0))
        + random() * 0.5
        as score
    from candidates cand
    left join public.follows flw on flw.follower_id = v_uid and flw.followee_id = cand.creator_id
    left join peer_pick pp on pp.comparison_id = cand.id
  ),
  ranked as (
    select
      s.id,
      row_number() over (partition by s.category_id order by s.score desc)
        / (w.weight * (0.7 + random() * 0.6)) as cat_key,
      case when s.house or s.creator_id is null then 1
           else row_number() over (partition by s.creator_id order by s.score desc) end as creator_rn
    from scored s
    join weights w on w.category_id = s.category_id
  )
  select r.id from ranked r
  order by r.cat_key * (1 + 0.8 * (r.creator_rn - 1)), random()
  limit least(greatest(p_limit, 1), 100);
end;
$function$;
