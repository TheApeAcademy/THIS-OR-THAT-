-- 1) Trivia questions are keyed by question + answers, not answers alone.
--    "Which planet spins slower? Mercury/Venus" and "Which is hotter?
--    Mercury/Venus" are different questions, not duplicate debates.
-- 2) Photo matcher bookkeeping: where each option photo came from, its
--    credit line (Wikimedia licences require attribution), a cache so the
--    same real-world thing is fetched once, and the job's work queue.

-- ------------------------------------------------------------------
-- 1. Quiz-aware topic keys
-- ------------------------------------------------------------------
drop function if exists public.find_topic_conflict(text[], text, text, text);
drop function if exists public.topic_key_for(text[], text, text);

create or replace function public.topic_key_for(
  p_labels text[], p_prompt text default null, p_post_type text default null, p_is_quiz boolean default false
)
returns text
language sql
immutable
set search_path = public
as $$
  select case
    when p_post_type = 'hot_take' then 'take: ' || public.normalize_topic_text(p_prompt)
    else (
      select case when count(*) >= 2 then
        case when p_is_quiz then 'quiz: ' || coalesce(public.normalize_topic_text(p_prompt), '') || ' :: ' else '' end
        || string_agg(k, ' | ' order by k) end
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
       c.prompt, c.post_type, c.correct_side is not null)
   where c.id = v_id;
  return null;
end;
$$;

update public.comparisons c
   set topic_key = public.topic_key_for(
     (select array_agg(o.label) from public.comparison_options o where o.comparison_id = c.id),
     c.prompt, c.post_type, true)
 where c.correct_side is not null;

create or replace function public.find_topic_conflict(
  p_labels text[], p_prompt text default null, p_post_type text default null, p_angle text default null,
  p_is_quiz boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_key text := public.topic_key_for(p_labels, p_prompt, p_post_type, p_is_quiz);
  v_angle_key text := coalesce(public.normalize_topic_text(p_angle), '');
  v_root public.comparisons;
  v_hit public.comparisons;
begin
  if v_key is null then
    return jsonb_build_object('conflict', null, 'root_id', null);
  end if;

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
revoke execute on function public.find_topic_conflict(text[], text, text, text, boolean) from public, anon;
grant execute on function public.find_topic_conflict(text[], text, text, text, boolean) to authenticated;

-- ------------------------------------------------------------------
-- 2. Photo matcher
-- ------------------------------------------------------------------
alter table public.comparison_options
  add column if not exists image_source text,
  add column if not exists image_credit text,
  add column if not exists image_checked_at timestamptz;

alter table public.comparison_options drop constraint if exists comparison_options_image_source_check;
alter table public.comparison_options
  add constraint comparison_options_image_source_check
  check (image_source is null or image_source in ('wikimedia', 'pexels', 'unsplash'));

-- Clients can't claim a stock/Wikimedia source or forge a credit line.
create or replace function private.guard_option_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.vote_count := 0;
    new.image_source := null;
    new.image_credit := null;
    new.image_checked_at := null;
  end if;
  return new;
end;
$$;

-- Lives in public so the edge function can reach it; RLS on with no
-- policies means only the service role can read or write it.
create table if not exists public.image_cache (
  key text primary key,          -- 'wiki:Nutella' or 'q:jar of peanut butter'
  url text,                      -- null = looked, found nothing usable
  source text,
  credit text,
  created_at timestamptz not null default now()
);
alter table public.image_cache enable row level security;
revoke all on public.image_cache from anon, authenticated;

-- Debates whose photos still need matching: placeholders, or stock photos
-- the old label-only search picked that were never checked. Newest house
-- posts and onboarding cards first - they're what new people see.
create or replace function public.photo_queue(p_limit int default 8)
returns setof uuid
language sql
stable
security definer
set search_path = public
as $$
  select c.id
    from public.comparisons c
   where c.status = 'active'
     and c.post_type <> 'hot_take'
     and exists (
       select 1 from public.comparison_options o
        where o.comparison_id = c.id
          and o.image_checked_at is null
          and (o.image_url ilike '%loremflickr.com%'
               or (o.image_source is null and o.image_url ilike '%/comparison-images/stock/%'))
     )
   order by c.is_onboarding desc, c.created_at desc
   limit least(greatest(p_limit, 1), 50);
$$;
revoke execute on function public.photo_queue(int) from public, anon, authenticated;
grant execute on function public.photo_queue(int) to service_role;
