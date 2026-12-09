-- Popular debates verify themselves.
--
-- When a debate crosses 250 votes and 10 comments it's stamped verified
-- (once, never revoked automatically) and its creator is notified. Done in
-- a BEFORE UPDATE trigger on the counters, so it's free (no cron) and
-- can't be set by clients: verified_at is overwritten by the guard below
-- unless this trigger set it.

alter table public.comparisons add column if not exists verified_at timestamptz;

create or replace function public.auto_verify_comparison()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
declare
  v_author uuid;
begin
  -- Clients can never set or clear it themselves.
  new.verified_at := old.verified_at;

  if old.verified_at is null
     and new.status = 'active'
     and new.vote_count >= 250
     and new.comment_count >= 10 then
    new.verified_at := now();

    v_author := coalesce(new.creator_id,
      (select user_id from private.anonymous_authors where comparison_id = new.id));
    if v_author is not null then
      insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
      values (v_author, null, 'debate_verified', 'comparison', new.id);
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.auto_verify_comparison() from public, anon, authenticated;

drop trigger if exists auto_verify_comparison on public.comparisons;
create trigger auto_verify_comparison
  before update on public.comparisons
  for each row execute function public.auto_verify_comparison();

alter table public.notifications drop constraint if exists notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in (
    'like_comparison', 'like_card', 'comment_comparison', 'comment_card',
    'reply_comment', 'follow', 'mention', 'card_view', 'debate_result',
    'duel_challenge_received', 'duel_challenge_accepted', 'duel_challenge_declined',
    'comment_like', 'debate_verified'
  ));

-- Anything already past the bar today gets verified now.
update public.comparisons set vote_count = vote_count
 where verified_at is null and status = 'active' and vote_count >= 250 and comment_count >= 10;
