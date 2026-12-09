-- Age gate + terms acceptance.
--
-- Every account confirms a birthdate (13+) and accepts the Terms/Privacy
-- once, through confirm_age(). The stamps can't be forged from the client
-- (a guard trigger only lets confirm_age() write them), and onboarding
-- can't be completed without them, so the gate holds even if someone
-- skips the UI and talks to PostgREST directly.

alter table public.profiles
  add column if not exists age_verified_at timestamptz,
  add column if not exists terms_accepted_at timestamptz;

create or replace function public.guard_age_gate_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(current_setting('app.age_gate', true), '') <> 'on' then
    -- Only confirm_age() may stamp these.
    new.age_verified_at := old.age_verified_at;
    new.terms_accepted_at := old.terms_accepted_at;

    if new.birthdate is distinct from old.birthdate
       and new.birthdate is not null
       and new.birthdate > (current_date - interval '13 years')::date then
      raise exception 'You must be at least 13 to use This or That.';
    end if;
  end if;

  if old.onboarding_completed_at is null
     and new.onboarding_completed_at is not null
     and new.age_verified_at is null then
    raise exception 'Confirm your age before finishing sign-up.';
  end if;

  return new;
end;
$$;

revoke execute on function public.guard_age_gate_columns() from public, anon, authenticated;

drop trigger if exists guard_age_gate_columns on public.profiles;
create trigger guard_age_gate_columns
  before update on public.profiles
  for each row execute function public.guard_age_gate_columns();

-- Returns true when the caller is 13+ (and stamps the profile), false when
-- they're under 13 - the app then deletes the account, nothing is stored.
create or replace function public.confirm_age(p_birthdate date)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if p_birthdate is null or p_birthdate > current_date or p_birthdate < date '1900-01-01' then
    raise exception 'Enter a real birthdate.';
  end if;

  if p_birthdate > (current_date - interval '13 years')::date then
    return false;
  end if;

  perform set_config('app.age_gate', 'on', true);
  update public.profiles
     set birthdate = p_birthdate,
         age_verified_at = now(),
         terms_accepted_at = now()
   where id = v_uid;
  perform set_config('app.age_gate', '', true);
  return true;
end;
$$;

revoke execute on function public.confirm_age(date) from public, anon;
grant execute on function public.confirm_age(date) to authenticated;
