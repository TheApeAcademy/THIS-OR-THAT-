-- First-party error monitoring: server errors (instrumentation.ts) and
-- client crashes (error boundaries + window.onerror) land here, and admins
-- read them on the admin page. Writes go through a definer RPC with
-- truncation and a global rate cap, so it can't be used to flood the DB.

create table if not exists public.error_events (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source text not null check (source in ('server', 'client')),
  message text not null,
  digest text,
  path text,
  context text,
  user_agent text,
  user_id uuid references public.profiles(id) on delete set null
);
create index if not exists error_events_created_idx on public.error_events (created_at desc);

alter table public.error_events enable row level security;
revoke all on public.error_events from anon, authenticated;
grant select on public.error_events to authenticated;

drop policy if exists "admins read error events" on public.error_events;
create policy "admins read error events"
  on public.error_events for select
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

create or replace function public.log_error_event(
  p_source text,
  p_message text,
  p_digest text default null,
  p_path text default null,
  p_context text default null,
  p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_source not in ('server', 'client') or coalesce(btrim(p_message), '') = '' then
    return;
  end if;
  -- Global cap: plenty for real errors, useless for flooding.
  if (select count(*) from public.error_events where created_at > now() - interval '10 minutes') >= 500 then
    return;
  end if;
  insert into public.error_events (source, message, digest, path, context, user_agent, user_id)
  values (
    p_source,
    left(p_message, 1000),
    left(p_digest, 100),
    left(p_path, 300),
    left(p_context, 500),
    left(p_user_agent, 300),
    auth.uid()
  );
  -- Keep 30 days.
  delete from public.error_events where created_at < now() - interval '30 days';
end;
$$;
revoke execute on function public.log_error_event(text, text, text, text, text, text) from public;
grant execute on function public.log_error_event(text, text, text, text, text, text) to anon, authenticated;
