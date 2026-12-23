-- SECURITY: the "users can update own profile" policy is row-level only, so a
-- signed-in user could PATCH any column of their own row through the API:
-- is_admin (full moderation access, real names behind anonymous posts),
-- is_pro, suspended_at, verification, streaks and reputation.
--
-- Requests that arrive as a normal client keep the old value for everything
-- the server owns. Security-definer functions and the service role run as
-- another role, so scoring, payments and moderation are unaffected, and a
-- real admin can still verify and suspend.
create or replace function private.guard_profile_columns()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_client boolean := current_user in ('authenticated', 'anon');
begin
  if not v_client then
    return new;
  end if;

  if tg_op = 'INSERT' then
    -- Profiles are created by the sign-up trigger. A hand-made insert gets
    -- none of the privileged fields.
    new.is_admin := false;
    new.is_pro := false;
    new.pro_expires_at := null;
    new.is_seed_account := false;
    new.suspended_at := null;
    new.verification_type := 'none';
    new.verified_at := null;
    new.follower_count := 0;
    new.following_count := 0;
    new.reputation := 0;
    return new;
  end if;

  -- Nobody becomes an admin through the API, not even by way of another admin.
  new.is_admin := old.is_admin;
  new.is_pro := old.is_pro;
  new.pro_expires_at := old.pro_expires_at;
  new.is_seed_account := old.is_seed_account;
  new.id := old.id;
  new.created_at := old.created_at;
  new.follower_count := old.follower_count;
  new.following_count := old.following_count;
  new.reputation := old.reputation;
  new.current_streak := old.current_streak;
  new.longest_streak := old.longest_streak;
  new.last_active_date := old.last_active_date;
  new.streak_freezes := old.streak_freezes;
  new.play_streak := old.play_streak;
  new.play_best_streak := old.play_best_streak;
  new.call_streak := old.call_streak;
  new.best_call_streak := old.best_call_streak;
  new.calls_total := old.calls_total;
  new.calls_correct := old.calls_correct;
  new.predict_points := old.predict_points;
  new.predict_streak := old.predict_streak;
  new.predict_best_streak := old.predict_best_streak;
  new.predict_total := old.predict_total;
  new.predict_correct := old.predict_correct;
  new.clip_takedowns := old.clip_takedowns;
  new.clips_paused_until := old.clips_paused_until;

  if not public.current_user_is_admin() then
    new.suspended_at := old.suspended_at;
    new.verification_type := old.verification_type;
    new.verified_at := old.verified_at;
  end if;
  return new;
end;
$$;

drop trigger if exists a0_guard_profile_columns on public.profiles;
create trigger a0_guard_profile_columns before insert or update on public.profiles
  for each row execute function private.guard_profile_columns();
