-- Debates are screened in the database too, not only in the app.
--
-- Before: createComparison asked moderate-text / moderate-image first, but
-- anyone inserting through the API with their own token skipped both, and an
-- edit could swap in anything. Comments were already covered (0104); this
-- does the same for comparisons and their options: a trigger hands each new
-- or changed debate to moderate-text, which checks the words and the images
-- and pulls it if it breaks the guidelines. moderation_removed_at is final
-- unless an admin acts.

alter table public.comparisons add column if not exists moderation_removed_at timestamptz;

create or replace function private.guard_comparison_moderation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin boolean := coalesce((select is_admin from public.profiles where id = auth.uid()), false);
begin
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
revoke execute on function private.guard_comparison_moderation() from public, anon, authenticated;

drop trigger if exists guard_comparison_moderation on public.comparisons;
create trigger guard_comparison_moderation before insert or update on public.comparisons
  for each row execute function private.guard_comparison_moderation();

create or replace function private.moderate_comparison(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_cfg private.push_config;
begin
  select * into v_cfg from private.push_config where id;
  if v_cfg.moderate_url is null or not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'net' and p.proname = 'http_post'
  ) then
    return;
  end if;
  begin
    execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 60000)'
      using v_cfg.moderate_url,
            jsonb_build_object('table', 'comparisons', 'id', p_id),
            jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_cfg.secret);
  exception when others then
    null; -- screening must never stop a post from saving
  end;
end;
$$;
revoke execute on function private.moderate_comparison(uuid) from public, anon, authenticated;

-- Statement-level on options, so a two-sided debate is checked once with both
-- sides present instead of once per side. Only signed-in writes are screened:
-- the seed scripts and the photo matcher (no auth.uid()) are trusted.
create or replace function private.moderate_new_options()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is not null then
    for v_id in select distinct comparison_id from new_rows loop
      perform private.moderate_comparison(v_id);
    end loop;
  end if;
  return null;
end;
$$;
revoke execute on function private.moderate_new_options() from public, anon, authenticated;

create or replace function private.moderate_changed_options()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if auth.uid() is not null then
    for v_id in
      select distinct n.comparison_id from new_rows n join old_rows o on o.id = n.id
      where (n.label, n.statement, n.image_url) is distinct from (o.label, o.statement, o.image_url)
    loop
      perform private.moderate_comparison(v_id);
    end loop;
  end if;
  return null;
end;
$$;
revoke execute on function private.moderate_changed_options() from public, anon, authenticated;

create or replace function private.moderate_changed_prompt()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    perform private.moderate_comparison(new.id);
  end if;
  return null;
end;
$$;
revoke execute on function private.moderate_changed_prompt() from public, anon, authenticated;

drop trigger if exists moderate_new_options on public.comparison_options;
create trigger moderate_new_options after insert on public.comparison_options
  referencing new table as new_rows for each statement execute function private.moderate_new_options();
drop trigger if exists moderate_changed_options on public.comparison_options;
create trigger moderate_changed_options after update on public.comparison_options
  referencing old table as old_rows new table as new_rows for each statement execute function private.moderate_changed_options();
drop trigger if exists moderate_changed_prompt on public.comparisons;
create trigger moderate_changed_prompt after update of prompt on public.comparisons
  for each row when (new.prompt is distinct from old.prompt) execute function private.moderate_changed_prompt();
