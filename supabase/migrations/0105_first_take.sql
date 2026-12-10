-- "First take": the first top-level comment on a debate gets +3 reputation,
-- and a user's first ever first-take earns the first_take achievement.
-- Gives an empty debate a reason to be the one who opens it.

alter table public.achievements drop constraint if exists achievements_type_check;
alter table public.achievements add constraint achievements_type_check check (type in (
  'first_vote', 'first_comment', 'first_comparison', 'streak_3', 'streak_7', 'trivia_master', 'first_take'
));

create or replace function private.reward_first_take()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.parent_comment_id is not null then
    return null;
  end if;
  if exists (
    select 1 from public.comments c
    where c.comparison_id = new.comparison_id
      and c.parent_comment_id is null
      and c.id <> new.id
  ) then
    return null;
  end if;
  update public.profiles set reputation = reputation + 3 where id = new.user_id;
  insert into public.achievements (user_id, type) values (new.user_id, 'first_take')
  on conflict do nothing;
  return null;
end;
$$;

revoke execute on function private.reward_first_take() from public, anon, authenticated;

drop trigger if exists reward_first_take on public.comments;
create trigger reward_first_take
  after insert on public.comments
  for each row execute function private.reward_first_take();
