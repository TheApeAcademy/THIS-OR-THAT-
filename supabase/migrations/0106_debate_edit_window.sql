-- Typo window: a debate's author can fix the question and option labels for
-- 10 minutes after posting, and only while nobody has voted. Once one vote
-- lands, the words people voted on are locked forever.

create or replace function public.edit_comparison(p_comparison_id uuid, p_prompt text, p_labels jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_created timestamptz;
  v_prompt text := nullif(btrim(coalesce(p_prompt, '')), '');
  v_item jsonb;
  v_label text;
  v_seen text[] := '{}';
begin
  if not public.owns_comparison(p_comparison_id) then
    raise exception 'You can only edit your own debates.' using errcode = 'P0001';
  end if;

  select created_at into v_created from public.comparisons where id = p_comparison_id for update;
  if v_created < now() - interval '10 minutes' then
    raise exception 'The 10-minute edit window has closed.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.votes where comparison_id = p_comparison_id) then
    raise exception 'Someone already voted, so the wording is locked.' using errcode = 'P0001';
  end if;
  if v_prompt is not null and char_length(v_prompt) > 200 then
    raise exception 'Question is too long (200 max).' using errcode = 'P0001';
  end if;
  if jsonb_typeof(p_labels) <> 'array' then
    raise exception 'Bad options.' using errcode = 'P0001';
  end if;

  for v_item in select * from jsonb_array_elements(p_labels) loop
    v_label := btrim(coalesce(v_item->>'label', ''));
    if char_length(v_label) not between 1 and 60 then
      raise exception 'Each option needs 1-60 characters.' using errcode = 'P0001';
    end if;
    if lower(v_label) = any(v_seen) then
      raise exception 'Options must be different.' using errcode = 'P0001';
    end if;
    v_seen := v_seen || lower(v_label);
    update public.comparison_options set label = v_label
     where id = (v_item->>'id')::uuid and comparison_id = p_comparison_id;
    if not found then
      raise exception 'That option is not part of this debate.' using errcode = 'P0001';
    end if;
  end loop;

  update public.comparisons set prompt = v_prompt where id = p_comparison_id;
end;
$$;

revoke execute on function public.edit_comparison(uuid, text, jsonb) from public, anon;
grant execute on function public.edit_comparison(uuid, text, jsonb) to authenticated;

-- ------------------------------------------------------------------
-- Column guard. The "creators can update own comparisons" policy lets the
-- API write every column, so a creator could set vote_count = 10000 (which
-- auto-verifies), flip is_sponsored, or rewrite the question after people
-- voted. Counters and system fields are now only writable by the
-- database's own functions (security definer) and admins; the wording only
-- changes through edit_comparison above.
-- Named "a0_" so it runs before auto_verify_comparison sees the row.
-- ------------------------------------------------------------------
-- Not security definer on purpose: current_user is then the role that ran
-- the statement - 'authenticated' for a direct API write, the owner for
-- writes made inside the database's own security-definer functions.
create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;
revoke execute on function public.current_user_is_admin() from public, anon;
grant execute on function public.current_user_is_admin() to authenticated;

create or replace function private.guard_comparison_columns()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_client boolean := current_user in ('authenticated', 'anon');
  v_admin boolean := v_client and public.current_user_is_admin();
begin
  if not v_client or v_admin then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.vote_count := 0;
    new.comment_count := 0;
    new.view_count := 0;
    new.like_count := 0;
    new.repost_count := 0;
    new.is_sponsored := false;
    new.sponsor_label := null;
    new.verified_at := null;
    new.final_result_notified_at := null;
    new.ai_opinion := null;
    new.ai_opinion_generated_at := null;
    new.is_onboarding := false;
    new.created_at := now();
    return new;
  end if;

  new.vote_count := old.vote_count;
  new.comment_count := old.comment_count;
  new.view_count := old.view_count;
  new.like_count := old.like_count;
  new.repost_count := old.repost_count;
  new.is_sponsored := old.is_sponsored;
  new.sponsor_label := old.sponsor_label;
  new.created_at := old.created_at;
  new.is_onboarding := old.is_onboarding;
  new.final_result_notified_at := old.final_result_notified_at;
  new.prompt := old.prompt;
  new.post_type := old.post_type;
  new.correct_side := old.correct_side;
  new.rematch_of_id := old.rematch_of_id;
  return new;
end;
$$;


drop trigger if exists a0_guard_comparison_columns on public.comparisons;
create trigger a0_guard_comparison_columns
  before insert or update on public.comparisons
  for each row execute function private.guard_comparison_columns();

-- New options always start at zero votes.
create or replace function private.guard_option_insert()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('authenticated', 'anon') then
    new.vote_count := 0;
  end if;
  return new;
end;
$$;


drop trigger if exists a0_guard_option_insert on public.comparison_options;
create trigger a0_guard_option_insert
  before insert on public.comparison_options
  for each row execute function private.guard_option_insert();
