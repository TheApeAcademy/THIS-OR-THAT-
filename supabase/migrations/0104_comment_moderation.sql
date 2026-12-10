-- Comments are checked AFTER they post (no waiting on an AI call): a
-- trigger hands each new/edited comment to the moderate-text function via
-- pg_net, which pulls it if it breaks the guidelines. A pulled comment is
-- stamped moderation_removed_at, which its author can't clear (the normal
-- delete/undo flips status freely; this one is final unless an admin acts).

alter table public.comments add column if not exists moderation_removed_at timestamptz;
alter table public.card_comments add column if not exists moderation_removed_at timestamptz;

alter table private.push_config add column if not exists moderate_url text;

create or replace function private.guard_moderation_removal()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin boolean := coalesce((select is_admin from public.profiles where id = auth.uid()), false);
begin
  -- Requests from signed-in users (auth.uid() set) can't stamp or clear the
  -- flag; the moderation function runs as service_role (no auth.uid()).
  if auth.uid() is not null and not v_admin then
    if tg_op = 'INSERT' then
      new.moderation_removed_at := null;
    else
      new.moderation_removed_at := old.moderation_removed_at;
    end if;
  end if;
  if new.moderation_removed_at is not null then
    new.status := 'removed';
  end if;
  return new;
end;
$$;
revoke execute on function private.guard_moderation_removal() from public, anon, authenticated;

create trigger guard_moderation_removal before insert or update on public.comments
  for each row execute function private.guard_moderation_removal();
create trigger guard_moderation_removal before insert or update on public.card_comments
  for each row execute function private.guard_moderation_removal();

create or replace function private.moderate_comment_async()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg private.push_config;
begin
  if new.status <> 'active' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.body is not distinct from old.body then
    return new;
  end if;
  select * into v_cfg from private.push_config where id;
  if v_cfg.moderate_url is null or not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'net' and p.proname = 'http_post'
  ) then
    return new;
  end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 30000)'
      using v_cfg.moderate_url,
            jsonb_build_object('table', tg_table_name, 'id', new.id),
            jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_cfg.secret);
  exception when others then
    null;
  end;
  return new;
end;
$$;
revoke execute on function private.moderate_comment_async() from public, anon, authenticated;

create trigger moderate_comment_async after insert or update of body on public.comments
  for each row execute function private.moderate_comment_async();
create trigger moderate_comment_async after insert or update of body on public.card_comments
  for each row execute function private.moderate_comment_async();

-- Tell the author why their comment vanished.
alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'like_comparison', 'like_card', 'comment_comparison', 'comment_card',
    'reply_comment', 'follow', 'mention', 'card_view', 'debate_result',
    'duel_challenge_received', 'duel_challenge_accepted', 'duel_challenge_declined',
    'comment_like', 'debate_verified', 'content_removed'
  ));
