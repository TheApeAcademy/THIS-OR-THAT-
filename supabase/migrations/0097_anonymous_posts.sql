-- Anonymous debates.
--
-- A debate posted anonymously never exposes its author to other users:
-- the client inserts it normally (so every existing insert check - rate
-- limits, suspension, deactivation - still applies), then an AFTER INSERT
-- trigger moves the author into private.anonymous_authors and blanks
-- creator_id inside the same transaction. Nobody else can ever read a row
-- with the author attached, there's no reputation tick to correlate, and
-- ownership (edit, delete, options, hashtags) goes through
-- owns_comparison(), which checks both places.

alter table public.comparisons add column if not exists is_anonymous boolean not null default false;

create table if not exists private.anonymous_authors (
  comparison_id uuid primary key references public.comparisons(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists anonymous_authors_user_idx on private.anonymous_authors (user_id, created_at desc);
revoke all on private.anonymous_authors from public, anon, authenticated;

create or replace function public.owns_comparison(p_comparison_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, private
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.comparisons c where c.id = p_comparison_id and c.creator_id = auth.uid())
    or exists (select 1 from private.anonymous_authors a where a.comparison_id = p_comparison_id and a.user_id = auth.uid())
  );
$$;
revoke execute on function public.owns_comparison(uuid) from public, anon;
grant execute on function public.owns_comparison(uuid) to authenticated;

-- Which of these debates are mine? (for owner UI on anonymous posts)
create or replace function public.my_comparison_ids(p_ids uuid[])
returns setof uuid
language sql
stable
security definer
set search_path = public, private
as $$
  select c.id from public.comparisons c
   where c.id = any(p_ids) and c.creator_id = auth.uid()
  union
  select a.comparison_id from private.anonymous_authors a
   where a.comparison_id = any(p_ids) and a.user_id = auth.uid();
$$;
revoke execute on function public.my_comparison_ids(uuid[]) from public, anon;
grant execute on function public.my_comparison_ids(uuid[]) to authenticated;

create or replace function public.apply_comparison_anonymity()
returns trigger
language plpgsql
security definer
set search_path = public, private
as $$
begin
  if new.is_anonymous and new.creator_id is not null then
    insert into private.anonymous_authors (comparison_id, user_id) values (new.id, new.creator_id)
    on conflict (comparison_id) do nothing;
    -- Followers-only makes no sense without an author.
    update public.comparisons set creator_id = null, visibility = 'public', pinned_at = null where id = new.id;
  end if;
  return null;
end;
$$;
revoke execute on function public.apply_comparison_anonymity() from public, anon, authenticated;

drop trigger if exists a_apply_comparison_anonymity on public.comparisons;
create trigger a_apply_comparison_anonymity
  after insert on public.comparisons
  for each row execute function public.apply_comparison_anonymity();

-- is_anonymous is decided at creation and can't be flipped later (turning
-- it off would unmask; turning it on after the fact can't un-ring a bell).
create or replace function public.guard_comparison_anonymity()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.is_anonymous is distinct from old.is_anonymous then
    new.is_anonymous := old.is_anonymous;
  end if;
  if old.is_anonymous and new.creator_id is not null and current_user <> 'postgres' then
    new.creator_id := old.creator_id;
  end if;
  if new.is_anonymous then
    new.pinned_at := null;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_comparison_anonymity() from public, anon, authenticated;

drop trigger if exists guard_comparison_anonymity on public.comparisons;
create trigger guard_comparison_anonymity
  before update on public.comparisons
  for each row execute function public.guard_comparison_anonymity();

-- No reputation/achievement tick for anonymous posts: a +2 landing on a
-- profile the moment an anonymous debate appears would out the author.
create or replace function public.handle_comparison_created()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  if new.creator_id is not null and not new.is_anonymous then
    update public.profiles set reputation = reputation + 2 where id = new.creator_id;

    if (select count(*) from public.comparisons where creator_id = new.creator_id) = 1 then
      insert into public.achievements (user_id, type) values (new.creator_id, 'first_comparison')
      on conflict do nothing;
    end if;
  end if;
  return new;
end;
$$;

-- Ownership policies now recognise anonymous authors too.
drop policy if exists "active comparisons are publicly readable" on public.comparisons;
create policy "active comparisons are publicly readable"
  on public.comparisons for select
  using (status = 'active' or creator_id = auth.uid() or public.owns_comparison(id));

drop policy if exists "creators can update own comparisons" on public.comparisons;
create policy "creators can update own comparisons"
  on public.comparisons for update
  using (auth.uid() = creator_id or public.owns_comparison(id));

drop policy if exists "creators can delete own comparisons" on public.comparisons;
create policy "creators can delete own comparisons"
  on public.comparisons for delete
  using (auth.uid() = creator_id or public.owns_comparison(id));

drop policy if exists "creators can insert options for own comparison" on public.comparison_options;
create policy "creators can insert options for own comparison"
  on public.comparison_options for insert
  with check (public.owns_comparison(comparison_id));

drop policy if exists "creators can tag their own comparison with hashtags" on public.comparison_hashtags;
create policy "creators can tag their own comparison with hashtags"
  on public.comparison_hashtags for insert
  with check (public.owns_comparison(comparison_id));

-- Rate limit counts anonymous posts too.
create or replace function public.recent_comparison_count()
returns bigint
language sql
stable
security definer
set search_path = public, private
as $$
  select
    (select count(*) from public.comparisons c
      where c.creator_id = auth.uid() and c.created_at > now() - interval '1 day')
    + (select count(*) from private.anonymous_authors a
      where a.user_id = auth.uid() and a.created_at > now() - interval '1 day');
$$;
revoke execute on function public.recent_comparison_count() from public, anon;
grant execute on function public.recent_comparison_count() to authenticated;

drop policy if exists "rate limit comparison creation" on public.comparisons;
create policy "rate limit comparison creation"
  on public.comparisons as restrictive for insert
  with check (public.recent_comparison_count() < 30);

-- My own anonymous debates (for data export / my posts).
create or replace function public.get_my_anonymous_comparison_ids()
returns setof uuid
language sql
stable
security definer
set search_path = public, private
as $$
  select comparison_id from private.anonymous_authors where user_id = auth.uid() order by created_at desc;
$$;
revoke execute on function public.get_my_anonymous_comparison_ids() from public, anon;
grant execute on function public.get_my_anonymous_comparison_ids() to authenticated;

-- Moderators see through the mask, like admin_get_comments.
create or replace function public.admin_comparison_authors(p_ids uuid[])
returns table (comparison_id uuid, author_id uuid, author_username text)
language plpgsql
stable
security definer
set search_path = public, private
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  return query
    select c.id, coalesce(c.creator_id, a.user_id), pr.username
      from public.comparisons c
      left join private.anonymous_authors a on a.comparison_id = c.id
      left join public.profiles pr on pr.id = coalesce(c.creator_id, a.user_id)
     where c.id = any(p_ids);
end;
$$;
revoke execute on function public.admin_comparison_authors(uuid[]) from public, anon;
grant execute on function public.admin_comparison_authors(uuid[]) to authenticated;
