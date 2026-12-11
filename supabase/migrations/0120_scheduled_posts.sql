-- Timing: schedule a post to go live later.
-- A scheduled post has status 'scheduled' and opens_at; the RLS select
-- policy already hides non-active posts from everyone but the creator.
-- The every-minute sweep opens due posts as brand new (created_at = now)
-- and tells the creator with a 'poll_live' notification.

alter table public.comparisons drop constraint comparisons_status_check;
alter table public.comparisons add constraint comparisons_status_check
  check (status = any (array['active', 'hidden', 'removed', 'scheduled']));

alter table public.comparisons add column if not exists opens_at timestamptz;
create index if not exists comparisons_scheduled_idx on public.comparisons (opens_at) where status = 'scheduled';

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type = any (array['like_comparison', 'like_card', 'comment_comparison', 'comment_card', 'reply_comment',
    'follow', 'mention', 'card_view', 'debate_result', 'debate_result_creator', 'duel_challenge_received',
    'duel_challenge_accepted', 'duel_challenge_declined', 'comment_like', 'debate_verified', 'content_removed',
    'prediction_settle', 'poll_live']));

-- Clients may create a scheduled post (opens 5 min to 30 days ahead) but
-- may not move a post into or out of 'scheduled', or change opens_at, by
-- a plain update: that goes through the RPCs below.
create or replace function private.guard_comparison_columns()
 returns trigger
 language plpgsql
 set search_path to 'public'
as $function$
declare
  v_client boolean := current_user in ('authenticated', 'anon');
  v_admin boolean := v_client and public.current_user_is_admin();
begin
  new.angle := nullif(btrim(coalesce(new.angle, '')), '');
  new.angle_key := coalesce(public.normalize_topic_text(new.angle), '');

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
    new.heat := 0;
    new.trending_since := null;
    new.topic_key := null;
    if new.status = 'scheduled' then
      if new.opens_at is null or new.opens_at < now() + interval '4 minutes'
         or new.opens_at > now() + interval '30 days 5 minutes' then
        raise exception 'Schedule it between 5 minutes and 30 days from now';
      end if;
      if new.expires_at is not null and new.expires_at < new.opens_at + interval '9 minutes' then
        raise exception 'It has to run for at least 10 minutes after it goes live';
      end if;
    elsif new.status <> 'active' then
      new.status := 'active';
      new.opens_at := null;
    else
      new.opens_at := null;
    end if;
    if new.parent_id is not null and not exists (
      select 1 from public.comparisons p where p.id = new.parent_id and p.status = 'active' and p.parent_id is null
    ) then
      new.parent_id := null;
    end if;
    if new.parent_id is null then
      new.angle := null;
      new.angle_key := '';
    end if;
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
  new.verified_at := old.verified_at;
  new.heat := old.heat;
  new.trending_since := old.trending_since;
  new.topic_key := old.topic_key;
  new.angle := old.angle;
  new.angle_key := old.angle_key;
  new.parent_id := old.parent_id;
  new.opens_at := old.opens_at;
  if (old.status = 'scheduled') <> (new.status = 'scheduled') then
    new.status := old.status;
  end if;
  return new;
end;
$function$;

-- Opens one scheduled post now: brand new in the feed, creator notified.
create or replace function private.open_scheduled(p_id uuid, p_notify boolean)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_creator uuid;
  v_len interval;
begin
  select creator_id, case when expires_at is not null then expires_at - coalesce(opens_at, now()) end
    into v_creator, v_len
  from public.comparisons where id = p_id and status = 'scheduled'
  for update;
  if not found then return; end if;

  update public.comparisons
     set status = 'active',
         created_at = now(),
         -- Posting early keeps the same running time; on schedule it's unchanged.
         expires_at = case when v_len is null then null else now() + v_len end,
         opens_at = null
   where id = p_id;

  if p_notify and v_creator is not null then
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
    values (v_creator, null::uuid, 'poll_live', 'comparison', p_id);
  end if;
end;
$function$;

create or replace function private.open_due_scheduled()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_id uuid;
begin
  for v_id in
    select id from public.comparisons
    where status = 'scheduled' and opens_at <= now()
    order by opens_at
    limit 100
    for update skip locked
  loop
    perform private.open_scheduled(v_id, true);
  end loop;
end;
$function$;

-- Creator: post a scheduled poll right now.
create or replace function public.post_scheduled_now(p_id uuid)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not exists (select 1 from public.comparisons where id = p_id and status = 'scheduled' and creator_id = auth.uid()) then
    raise exception 'Not your scheduled poll';
  end if;
  perform private.open_scheduled(p_id, false);
end;
$function$;

-- Creator: move a scheduled poll's open time (and end time with it).
create or replace function public.reschedule_comparison(p_id uuid, p_opens_at timestamptz, p_expires_at timestamptz)
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if not exists (select 1 from public.comparisons where id = p_id and status = 'scheduled' and creator_id = auth.uid()) then
    raise exception 'Not your scheduled poll';
  end if;
  if p_opens_at < now() + interval '4 minutes' or p_opens_at > now() + interval '30 days 5 minutes' then
    raise exception 'Schedule it between 5 minutes and 30 days from now';
  end if;
  if p_expires_at is not null and (p_expires_at < p_opens_at + interval '9 minutes'
     or p_expires_at > p_opens_at + interval '30 days 5 minutes') then
    raise exception 'It has to run between 10 minutes and 30 days';
  end if;
  update public.comparisons set opens_at = p_opens_at, expires_at = p_expires_at where id = p_id;
end;
$function$;

revoke all on function public.post_scheduled_now(uuid) from public, anon;
revoke all on function public.reschedule_comparison(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.post_scheduled_now(uuid) to authenticated;
grant execute on function public.reschedule_comparison(uuid, timestamptz, timestamptz) to authenticated;
revoke all on function private.open_scheduled(uuid, boolean) from public, anon, authenticated;
revoke all on function private.open_due_scheduled() from public, anon, authenticated;

create or replace function public.sweep_expired_comparisons()
 returns void
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_id uuid;
  v_type text;
  v_creator uuid;
begin
  perform private.open_due_scheduled();

  for v_id, v_type in
    select c.id, c.post_type from public.comparisons c
    where c.expires_at is not null and c.expires_at <= now() and c.final_result_notified_at is null
      and c.status <> 'scheduled'
    order by c.expires_at
    limit 50
    for update skip locked
  loop
    if v_type = 'prediction' then
      v_creator := private.comparison_author(v_id);
      if v_creator is not null then
        insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
        values (v_creator, null::uuid, 'prediction_settle', 'comparison', v_id);
      end if;
      update public.comparisons set final_result_notified_at = now() where id = v_id;
    else
      perform private.settle_comparison(v_id);
    end if;
  end loop;
  perform private.advance_brackets();
end;
$function$;
