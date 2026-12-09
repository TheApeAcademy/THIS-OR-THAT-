-- Web push: each browser/device a user turns notifications on for is a row
-- here. When a notification row is created, a trigger pings the send-push
-- edge function (via pg_net), which fans it out to that user's devices.
-- The function URL, shared secret and VAPID keys live in private.push_config
-- and are set outside of migrations so no secret lands in the repo.

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null unique check (endpoint like 'https://%' and length(endpoint) < 1000),
  p256dh text not null check (length(p256dh) < 200),
  auth text not null check (length(auth) < 100),
  user_agent text check (length(user_agent) < 400),
  created_at timestamptz not null default now(),
  last_sent_at timestamptz
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "own push subscriptions readable" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy "own push subscriptions insertable" on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
create policy "own push subscriptions deletable" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());
-- A cap a real person never hits (phones, laptops, a reinstall or two).
create policy "push subscription cap" on public.push_subscriptions
  as restrictive for insert to authenticated
  with check ((select count(*) from public.push_subscriptions p where p.user_id = auth.uid()) < 10);
revoke all on public.push_subscriptions from public, anon;
grant select, insert, delete on public.push_subscriptions to authenticated;

-- Re-subscribing the same browser (endpoint) moves it to whoever is signed
-- in now, so a shared device never pushes the previous user's alerts.
create or replace function public.save_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;
  if p_endpoint not like 'https://%' then
    raise exception 'Invalid push endpoint.';
  end if;
  if (select count(*) from public.push_subscriptions where user_id = auth.uid() and endpoint <> p_endpoint) >= 10 then
    raise exception 'Too many devices - turn notifications off on an old one first.';
  end if;
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 399))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
        user_agent = excluded.user_agent, created_at = now();
end;
$$;
revoke execute on function public.save_push_subscription(text, text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text) to authenticated;

create table if not exists private.push_config (
  id boolean primary key default true check (id),
  function_url text not null,
  secret text not null,
  vapid_public text not null,
  vapid_private text not null,
  vapid_subject text not null default 'mailto:noreply@zebraish.com'
);
revoke all on private.push_config from public, anon, authenticated;

-- The send-push function reads its config through this, as service_role only.
create or replace function public.get_push_config()
returns table(secret text, vapid_public text, vapid_private text, vapid_subject text)
language sql
stable
security definer
set search_path = public
as $$
  select secret, vapid_public, vapid_private, vapid_subject from private.push_config where id;
$$;
revoke execute on function public.get_push_config() from public, anon, authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.get_push_config() to service_role;
  end if;
end $$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net;
  end if;
end $$;

create or replace function private.push_on_notification()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg private.push_config;
begin
  -- Card views are too frequent to buzz a phone for.
  if new.type = 'card_view' then
    return new;
  end if;
  if not exists (select 1 from public.push_subscriptions where user_id = new.recipient_id) then
    return new;
  end if;
  if exists (
    select 1 from public.profiles
    where id = new.recipient_id and new.type = any(muted_notification_types)
  ) then
    return new;
  end if;
  select * into v_cfg from private.push_config where id;
  if v_cfg.function_url is null or not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'net' and p.proname = 'http_post'
  ) then
    return new;
  end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
      using v_cfg.function_url,
            jsonb_build_object('notification_id', new.id),
            jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_cfg.secret);
  exception when others then
    -- Never let a push failure block the action that caused it.
    null;
  end;
  return new;
end;
$$;
revoke execute on function private.push_on_notification() from public, anon, authenticated;

create trigger push_on_notification
  after insert on public.notifications
  for each row execute function private.push_on_notification();
