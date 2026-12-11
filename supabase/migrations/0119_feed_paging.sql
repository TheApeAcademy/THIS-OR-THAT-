-- Infinite feed: get_feed_order takes the ids the viewer has already been
-- shown in this session and skips them, so each page brings new posts
-- instead of the feed ending after the first 30.
drop function if exists public.get_feed_order(uuid, integer);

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
          exp(-greatest(extract(epoch from (now() - cand.created_at)) / 86400.0 - 1, 0) / 14.0)
          + ln(1 + greatest(cand.heat, 0)) / 3.0
          + case when cand.trending_since is not null then 0.6 else 0 end
          + case when cand.verified_at is not null then 0.3 else 0 end
          + 0.5 * ln(1 + cand.vote_count + cand.comment_count * 3) / (1 + extract(epoch from (now() - cand.created_at)) / 86400.0)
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
$function$;

grant execute on function public.get_feed_order(uuid, integer, uuid[]) to anon, authenticated;
