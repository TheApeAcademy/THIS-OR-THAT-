-- No-AI Wikipedia photo pass: each debate is tried once (the AI matcher
-- still covers whatever this pass can't match with certainty).
create table if not exists public.photo_wiki_tried (
  comparison_id uuid primary key references public.comparisons(id) on delete cascade,
  tried_at timestamptz not null default now()
);
alter table public.photo_wiki_tried enable row level security;
revoke all on public.photo_wiki_tried from anon, authenticated;

create or replace function public.wiki_photo_queue(p_limit int default 25)
returns setof uuid
language sql stable security definer set search_path = public
as $$
  select c.id
  from public.comparisons c
  where c.status = 'active'
    and c.post_type <> 'hot_take'
    and not exists (select 1 from public.photo_wiki_tried t where t.comparison_id = c.id)
    and exists (
      select 1 from public.comparison_options o
      where o.comparison_id = c.id and o.image_source is null
        and (o.image_url ilike '%loremflickr.com%' or o.image_url like '%/comparison-images/stock/%'))
  order by c.is_onboarding desc, c.created_at desc
  limit least(greatest(p_limit, 1), 60);
$$;
revoke all on function public.wiki_photo_queue(int) from public, anon, authenticated;
grant execute on function public.wiki_photo_queue(int) to service_role;

-- The AI matcher only takes debates the free Wikipedia pass has already
-- tried, so the AI quota goes on what Wikipedia couldn't settle.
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
     and exists (select 1 from public.photo_wiki_tried t where t.comparison_id = c.id)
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

-- Every 2 minutes while anything is left for it.
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') or to_regclass('private.push_config') is null then
    return;
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'tot-wiki-photos';
  perform cron.schedule('tot-wiki-photos', '*/2 * * * *', $job$
    select net.http_post(
      url := regexp_replace(c.moderate_url, 'moderate-text$', 'backfill-stock-images'),
      body := '{"mode":"wiki"}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      timeout_milliseconds := 150000)
    from private.push_config c
    where exists (select 1 from public.wiki_photo_queue(1))
  $job$);
end $$;
