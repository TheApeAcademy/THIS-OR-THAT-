-- Onboarding picked its starter deck by fetching every debate in the chosen
-- categories and sampling in the app, which PostgREST caps at 1000 rows.
-- Pick a few random two-option debates per category here instead.
create or replace function public.get_onboarding_deck(p_category_ids uuid[], p_per_category int default 2)
returns table(comparison_id uuid)
language sql
stable
security invoker
set search_path = public
as $$
  select id from (
    select c.id,
           row_number() over (partition by c.category_id order by random()) as rn
    from public.comparisons c
    where c.status = 'active'
      and c.category_id = any(p_category_ids[1:30])
      and (c.expires_at is null or c.expires_at > now())
      and (select count(*) from public.comparison_options o where o.comparison_id = c.id) = 2
  ) ranked
  where rn <= least(greatest(p_per_category, 1), 5);
$$;
revoke execute on function public.get_onboarding_deck(uuid[], int) from public, anon;
grant execute on function public.get_onboarding_deck(uuid[], int) to authenticated;
