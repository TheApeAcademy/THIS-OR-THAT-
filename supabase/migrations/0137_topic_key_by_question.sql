-- One live debate per topic was keyed on the answers alone. Yes/No and Scale
-- debates all share the same answers, so the second one anyone posted was
-- refused as a duplicate of the first. Those are keyed by question instead;
-- predictions by question and answers. Bracket matchups have no key: they come
-- from the bracket, and shouldn't block a normal debate between the same two.
create or replace function public.topic_key_for(
  p_labels text[], p_prompt text default null, p_post_type text default null, p_is_quiz boolean default false
)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_post_type = 'bracket' then null
    when p_post_type = 'hot_take' then 'take: ' || public.normalize_topic_text(p_prompt)
    when p_post_type in ('yes_no', 'scale') then p_post_type || ': ' || public.normalize_topic_text(p_prompt)
    else (
      select case when count(*) >= 2 then
        case
          when p_post_type = 'prediction' then 'prediction: ' || coalesce(public.normalize_topic_text(p_prompt), '') || ' :: '
          when p_is_quiz then 'quiz: ' || coalesce(public.normalize_topic_text(p_prompt), '') || ' :: '
          else ''
        end || string_agg(k, ' | ' order by k) end
      from (select distinct public.normalize_topic_text(l) k from unnest(p_labels) l) x
      where k is not null
    )
  end;
$$;

update public.comparisons c
   set topic_key = public.topic_key_for(
     (select array_agg(o.label) from public.comparison_options o where o.comparison_id = c.id),
     c.prompt, c.post_type, c.correct_side is not null)
 where c.post_type in ('yes_no', 'scale', 'prediction', 'bracket');
