-- 0108 first put image_cache in the private schema, which the edge
-- function can't reach over the API. Public + RLS with no policies keeps
-- it service-role only. (0108 now creates it here directly; this is a no-op
-- on fresh databases.)
drop table if exists private.image_cache;
create table if not exists public.image_cache (
  key text primary key,
  url text,
  source text,
  credit text,
  created_at timestamptz not null default now()
);
alter table public.image_cache enable row level security;
revoke all on public.image_cache from anon, authenticated;
