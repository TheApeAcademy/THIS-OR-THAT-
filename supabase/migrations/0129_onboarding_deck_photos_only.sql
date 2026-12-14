-- Onboarding deck: only debates where both sides have a real photo.
-- Placeholder (loremflickr) or missing images fell back to letter cards.
CREATE OR REPLACE FUNCTION public.get_onboarding_deck(p_category_ids uuid[], p_per_category integer DEFAULT 2)
 RETURNS TABLE(comparison_id uuid)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select id from (
    select c.id,
           row_number() over (
             partition by c.category_id
             order by c.is_onboarding desc,
                      ln(1 + c.vote_count + c.heat) + random() * 1.5 desc
           ) as rn
    from public.comparisons c
    where c.status = 'active'
      and c.visibility = 'public'
      and c.correct_side is null
      and c.category_id = any(p_category_ids[1:30])
      and (c.expires_at is null or c.expires_at > now())
      and (select count(*) from public.comparison_options o
            where o.comparison_id = c.id
              and o.image_url is not null
              and o.image_url not ilike '%loremflickr.com%') = 2
      and (select count(*) from public.comparison_options o where o.comparison_id = c.id) = 2
  ) ranked
  where rn <= least(greatest(p_per_category, 1), 5);
$function$;
