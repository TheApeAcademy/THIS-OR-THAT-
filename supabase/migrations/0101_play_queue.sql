-- Play used to pull the same unordered 200 comparisons and filter out the
-- ones you'd voted on in the app, so a regular player ran dry after 200
-- even with thousands left, and subject counts were capped by PostgREST's
-- 1000-row page. Both move into SQL.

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
             else cat.slug = 'trivia' and (p_subject is null or c.subject = p_subject) end
    and (auth.uid() is null or not exists (
      select 1 from public.votes v where v.user_id = auth.uid() and v.comparison_id = c.id
    ))
  order by random()
  limit least(greatest(p_limit, 1), 50);
$$;
revoke execute on function public.get_play_queue(text, text, int) from public, anon;
grant execute on function public.get_play_queue(text, text, int) to anon, authenticated;

create or replace function public.get_trivia_subject_counts()
returns table(subject text, n bigint)
language sql
stable
security invoker
set search_path = public
as $$
  select c.subject, count(*)
  from public.comparisons c
  join public.categories cat on cat.id = c.category_id
  where cat.slug = 'trivia' and c.status = 'active' and c.subject is not null
  group by c.subject;
$$;
revoke execute on function public.get_trivia_subject_counts() from public, anon;
grant execute on function public.get_trivia_subject_counts() to anon, authenticated;
