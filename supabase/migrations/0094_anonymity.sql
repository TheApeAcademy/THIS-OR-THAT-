-- Anonymity: say what you actually think without it following you around.
--
-- The model, in three layers:
--
--   1. Votes are never shown with your name: only totals are public (that
--      was already true of the votes table). New: a vote can be marked
--      private, and then it never shows up as a specific pick in card
--      compare either. Private votes still count in results and in your own
--      Preference DNA.
--
--   2. Comments can be masked. A masked comment shows a mask ("Velvet
--      Falcon #3fa") instead of your profile. The mask is stable within one
--      comparison, so a back-and-forth stays readable, and different on
--      every other comparison, so masked comments can't be strung together
--      into a profile. The mask is an HMAC of (user, comparison) under a
--      server-only salt: nobody can precompute "what would @banks's mask be
--      here" and match it.
--
--   3. Anonymous mode (profiles.anonymous_mode) is the account-wide switch:
--      every new vote is private and every new comment is masked, whatever
--      the client sends.
--
-- None of this is UI-only. comments.user_id is no longer readable by the
-- API roles at all (column privileges), comments are read through
-- get_comments(), which nulls the author of masked comments, and
-- comments leave the Realtime publication, whose payloads would carry
-- user_id. Moderators still see the real author through
-- admin_get_comments().

-- ============================================================
-- Server-only salt for mask handles
-- ============================================================
create schema if not exists private;
revoke all on schema private from public;

create table if not exists private.app_secrets (
  name text primary key,
  value text not null
);
-- Supabase grants new objects to the API roles directly, so name them.
revoke all on schema private from anon, authenticated;
revoke all on private.app_secrets from public, anon, authenticated;

insert into private.app_secrets (name, value)
values ('anon_handle_salt', encode(extensions.gen_random_bytes(32), 'hex'))
on conflict (name) do nothing;

-- ============================================================
-- Account-wide anonymous mode
-- ============================================================
alter table public.profiles
  add column if not exists anonymous_mode boolean not null default false;

-- ============================================================
-- Mask handle: stable per (user, comparison), unlinkable across them
-- ============================================================
create or replace function public.anon_handle(p_user_id uuid, p_comparison_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  v_salt text;
  v_hash bytea;
  v_adjectives text[] := array[
    'Velvet','Neon','Quiet','Lucky','Cosmic','Frosty','Golden','Rapid',
    'Silent','Bold','Hazy','Electric','Mellow','Rogue','Sunny','Stormy',
    'Crimson','Lunar','Wild','Gentle','Swift','Misty','Royal','Rusty',
    'Brave','Sleepy','Shadow','Witty','Amber','Jade','Silver','Ivory'
  ];
  v_animals text[] := array[
    'Falcon','Otter','Panther','Fox','Heron','Lynx','Koala','Raven',
    'Gecko','Bison','Orca','Owl','Tiger','Moose','Badger','Cobra',
    'Dolphin','Ferret','Jaguar','Lemur','Mantis','Narwhal','Puffin','Quokka',
    'Rhino','Salmon','Toucan','Viper','Walrus','Yak','Zebra','Hawk'
  ];
begin
  select value into v_salt from private.app_secrets where name = 'anon_handle_salt';
  v_hash := hmac(p_user_id::text || ':' || p_comparison_id::text, v_salt, 'sha256');
  return v_adjectives[1 + get_byte(v_hash, 0) % 32]
    || ' ' || v_animals[1 + get_byte(v_hash, 1) % 32]
    || ' #' || substr(encode(v_hash, 'hex'), 5, 3);
end;
$$;
revoke all on function public.anon_handle(uuid, uuid) from public, anon, authenticated;

-- ============================================================
-- Votes: private votes
-- ============================================================
alter table public.votes
  add column if not exists is_private boolean not null default false;

create or replace function public.apply_vote_privacy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.profiles p where p.id = new.user_id and p.anonymous_mode) then
    new.is_private := true;
  end if;
  return new;
end;
$$;
revoke all on function public.apply_vote_privacy() from public, anon, authenticated;

drop trigger if exists apply_vote_privacy on public.votes;
create trigger apply_vote_privacy
  before insert or update on public.votes
  for each row execute function public.apply_vote_privacy();

-- ============================================================
-- Comments: masked comments
-- ============================================================
alter table public.comments
  add column if not exists is_anonymous boolean not null default false,
  add column if not exists anon_handle text,
  -- The public face of user_id: the author for a normal comment, null for
  -- a masked one. Clients read and embed this, never user_id.
  add column if not exists author_id uuid references public.profiles(id) on delete cascade;

update public.comments set author_id = user_id where author_id is null and not is_anonymous;

create index if not exists idx_comments_author on public.comments (author_id);

create or replace function public.apply_comment_anonymity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
    raise exception 'A comment''s author can''t be changed.';
  end if;

  if tg_op = 'INSERT'
     and exists (select 1 from public.profiles p where p.id = new.user_id and p.anonymous_mode) then
    new.is_anonymous := true;
  end if;

  if new.is_anonymous then
    new.author_id := null;
    new.anon_handle := public.anon_handle(new.user_id, new.comparison_id);
  else
    new.author_id := new.user_id;
    new.anon_handle := null;
  end if;
  return new;
end;
$$;
revoke all on function public.apply_comment_anonymity() from public, anon, authenticated;

drop trigger if exists apply_comment_anonymity on public.comments;
create trigger apply_comment_anonymity
  before insert or update on public.comments
  for each row execute function public.apply_comment_anonymity();

-- Hide user_id from the API roles. Writes still name user_id (insert's
-- with-check requires it to be the caller); reads go through author_id.
revoke select on public.comments from anon, authenticated;
grant select (
  id, comparison_id, option_id, parent_comment_id, body, like_count, status,
  created_at, edited_at, helpful_count, funny_count, convincing_count,
  is_anonymous, anon_handle, author_id
) on public.comments to anon, authenticated;

-- Realtime payloads carry every column, user_id included, so comments
-- leave the publication. Clients watch comparisons.comment_count instead.
do $$
begin
  if exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'comments'
  ) then
    alter publication supabase_realtime drop table public.comments;
  end if;
end $$;

-- ============================================================
-- Policies that read comments.user_id as the caller
-- ============================================================
-- Policy subqueries run with the caller's column privileges, so these move
-- into security-definer helpers.
create or replace function public.recent_comment_count(p_user_id uuid)
returns bigint
language sql
stable
security definer
set search_path = public
as $$
  select count(*) from public.comments
  where user_id = p_user_id and created_at > now() - interval '1 hour';
$$;
revoke all on function public.recent_comment_count(uuid) from public, anon;
grant execute on function public.recent_comment_count(uuid) to authenticated;

create or replace function public.comment_author_is_blocked(p_viewer uuid, p_comment_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.comments c
    where c.id = p_comment_id and public.is_blocked(p_viewer, c.user_id)
  );
$$;
revoke all on function public.comment_author_is_blocked(uuid, uuid) from public, anon;
grant execute on function public.comment_author_is_blocked(uuid, uuid) to authenticated;

drop policy if exists "rate limit comment posting" on public.comments;
create policy "rate limit comment posting"
  on public.comments as restrictive for insert
  to authenticated
  with check (public.recent_comment_count(auth.uid()) < 40);

-- The old version compared pc.id = pc.parent_comment_id (a row with
-- itself), which is never true, so replying across a block was never
-- stopped. This checks the parent the new reply actually points at.
drop policy if exists "blocked users cannot comment across a block" on public.comments;
create policy "blocked users cannot comment across a block"
  on public.comments as restrictive for insert
  to authenticated
  with check (
    not exists (
      select 1 from public.comparisons c
      where c.id = comments.comparison_id
        and c.creator_id is not null
        and public.is_blocked(auth.uid(), c.creator_id)
    )
    and (
      comments.parent_comment_id is null
      or not public.comment_author_is_blocked(auth.uid(), comments.parent_comment_id)
    )
  );

-- Deleting a comment is a soft status flip to 'removed', and Postgres
-- requires an updated row to stay visible under the SELECT policies. The
-- only one was "active comments are publicly readable", so every delete
-- (by its author, or by an admin from the report queue) failed with "new
-- row violates row-level security policy". Authors and admins can now see
-- the removed rows they act on; nobody else can.
drop policy if exists "authors can read own comments" on public.comments;
create policy "authors can read own comments"
  on public.comments for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "admins can read all comments" on public.comments;
create policy "admins can read all comments"
  on public.comments for select
  to authenticated
  using (exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin));

-- ============================================================
-- Reading comments
-- ============================================================
-- One read path for every surface (debate page, feed previews, public
-- debate links). Masked comments come back with no author. Blocks and
-- mutes are applied here, against the real author, so masking can't be
-- used to get around a block, and nothing about the author leaks to the
-- viewer in the process.
create or replace function public.get_comments(
  p_comparison_ids uuid[],
  p_top_per_comparison int default null
)
returns table (
  id uuid,
  comparison_id uuid,
  option_id uuid,
  parent_comment_id uuid,
  body text,
  like_count int,
  helpful_count int,
  funny_count int,
  convincing_count int,
  created_at timestamptz,
  edited_at timestamptz,
  is_anonymous boolean,
  anon_handle text,
  author_id uuid,
  author_username text,
  author_avatar_url text,
  is_mine boolean
)
language sql
stable
security definer
set search_path = public
as $$
  with visible as (
    select
      c.*,
      row_number() over (
        partition by c.comparison_id
        order by c.like_count desc, c.created_at desc
      ) as rn
    from public.comments c
    where c.comparison_id = any(p_comparison_ids)
      and c.status = 'active'
      and (
        auth.uid() is null
        or c.user_id = auth.uid()
        or (
          not public.is_blocked(auth.uid(), c.user_id)
          and not exists (
            select 1 from public.mutes m
            where m.muter_id = auth.uid() and m.muted_id = c.user_id
          )
        )
      )
      and (p_top_per_comparison is null or c.parent_comment_id is null)
  )
  select
    v.id,
    v.comparison_id,
    v.option_id,
    v.parent_comment_id,
    v.body,
    v.like_count,
    v.helpful_count,
    v.funny_count,
    v.convincing_count,
    v.created_at,
    v.edited_at,
    v.is_anonymous,
    v.anon_handle,
    v.author_id,
    p.username,
    coalesce(p.profile_photo_url, p.avatar_url),
    (auth.uid() is not null and v.user_id = auth.uid())
  from visible v
  left join public.profiles p on p.id = v.author_id
  where p_top_per_comparison is null or v.rn <= p_top_per_comparison
  order by v.created_at asc;
$$;
revoke all on function public.get_comments(uuid[], int) from public;
grant execute on function public.get_comments(uuid[], int) to anon, authenticated;

-- Your own comments, masked ones included (data export, history).
create or replace function public.get_my_comments()
returns table (id uuid, comparison_id uuid, body text, is_anonymous boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select c.id, c.comparison_id, c.body, c.is_anonymous, c.created_at
  from public.comments c
  where c.user_id = auth.uid()
  order by c.created_at desc;
$$;
revoke all on function public.get_my_comments() from public, anon;
grant execute on function public.get_my_comments() to authenticated;

-- Moderation sees through masks: a mask protects honesty, not abuse.
create or replace function public.admin_get_comments(p_ids uuid[])
returns table (id uuid, body text, status text, user_id uuid, username text, is_anonymous boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles pr where pr.id = auth.uid() and pr.is_admin) then
    raise exception 'Admins only.';
  end if;
  return query
    select c.id, c.body, c.status, c.user_id, p.username, c.is_anonymous
    from public.comments c
    left join public.profiles p on p.id = c.user_id
    where c.id = any(p_ids);
end;
$$;
revoke all on function public.admin_get_comments(uuid[]) from public, anon;
grant execute on function public.admin_get_comments(uuid[]) to authenticated;

-- ============================================================
-- Notifications from masked comments carry no actor
-- ============================================================
create or replace function public.handle_comment_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_creator_id uuid;
  v_parent_author_id uuid;
  v_actor uuid := case when new.is_anonymous then null else new.user_id end;
begin
  select creator_id into v_creator_id from public.comparisons where id = new.comparison_id;
  if v_creator_id is not null and v_creator_id <> new.user_id then
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
    values (v_creator_id, v_actor, 'comment_comparison', 'comparison', new.comparison_id);
  end if;

  if new.parent_comment_id is not null then
    select user_id into v_parent_author_id from public.comments where id = new.parent_comment_id;
    if v_parent_author_id is not null and v_parent_author_id <> new.user_id then
      insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
      values (v_parent_author_id, v_actor, 'reply_comment', 'comment', new.id);
    end if;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  select p.id, v_actor, 'mention', 'comparison', new.comparison_id
  from (
    select distinct lower(m[1]) as username
    from regexp_matches(new.body, '@([a-z0-9_]{3,20})', 'gi') as m
  ) mentioned
  join public.profiles p on lower(p.username) = mentioned.username
  where p.id <> new.user_id;

  return new;
end;
$$;

-- ============================================================
-- Card compare: private votes never surface, and no one can be compared
-- against an account built to extract their picks
-- ============================================================
-- Before this, compare_users(target, me) worked for anyone, logged out
-- included: vote on everything from a throwaway account and "agreements"
-- plus "differences" listed the target's exact picks. Now only public
-- votes take part, on both sides.
create or replace function public.compare_users(user_a uuid, user_b uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with
  va as (select comparison_id, option_id from public.votes where user_id = user_a and not is_private),
  vb as (select comparison_id, option_id from public.votes where user_id = user_b and not is_private),
  shared as (
    select va.comparison_id, va.option_id as a_opt, vb.option_id as b_opt
    from va join vb on va.comparison_id = vb.comparison_id
  ),
  totals as (
    select count(*)::int as total, (count(*) filter (where a_opt = b_opt))::int as agree from shared
  )
  select jsonb_build_object(
    'shared_comparisons', t.total,
    'agreed', t.agree,
    'compatibility_pct', case when t.total > 0 then round((t.agree::numeric / t.total) * 100, 1) else null end,
    'agreements', coalesce((
      select jsonb_agg(jsonb_build_object('comparison_id', x.comparison_id, 'option_label', x.label))
      from (
        select s.comparison_id, co.label
        from shared s join public.comparison_options co on co.id = s.a_opt
        where s.a_opt = s.b_opt
        limit 10
      ) x
    ), '[]'::jsonb),
    'differences', coalesce((
      select jsonb_agg(jsonb_build_object('comparison_id', x.comparison_id, 'user_a_label', x.la, 'user_b_label', x.lb))
      from (
        select s.comparison_id, coa.label as la, cob.label as lb
        from shared s
        join public.comparison_options coa on coa.id = s.a_opt
        join public.comparison_options cob on cob.id = s.b_opt
        where s.a_opt <> s.b_opt
        limit 10
      ) x
    ), '[]'::jsonb),
    'by_category', coalesce((
      select jsonb_agg(jsonb_build_object(
        'category_slug', cat.slug,
        'category_label', cat.label,
        'category_emoji', cat.emoji,
        'shared', cc.shared,
        'agreed', cc.agreed,
        'pct', round((cc.agreed::numeric / cc.shared) * 100, 1)
      ) order by cc.shared desc)
      from (
        select c.category_id, count(*) as shared, count(*) filter (where s.a_opt = s.b_opt) as agreed
        from shared s join public.comparisons c on c.id = s.comparison_id
        where c.category_id is not null
        group by c.category_id
        having count(*) >= 2
      ) cc
      join public.categories cat on cat.id = cc.category_id
    ), '[]'::jsonb)
  )
  from totals t;
$$;

-- ============================================================
-- Turning anonymous mode on or off
-- ============================================================
-- Turning it on also covers the past: every existing vote goes private and
-- every existing comment gets masked, so switching on means "hide me", not
-- "hide me from now on". Turning it off is forward-only: nothing already
-- masked is ever unmasked by a settings change. One security-definer call
-- so a long history isn't throttled by the per-row vote-switch rate limit.
create or replace function public.set_anonymous_mode(p_on boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  update public.profiles set anonymous_mode = p_on where id = auth.uid();

  if p_on then
    update public.votes set is_private = true where user_id = auth.uid() and not is_private;
    update public.comments set is_anonymous = true where user_id = auth.uid() and not is_anonymous;
  end if;
end;
$$;
revoke all on function public.set_anonymous_mode(boolean) from public, anon;
grant execute on function public.set_anonymous_mode(boolean) to authenticated;

-- One vote's privacy, for the "keep this pick off my card" switch.
-- Anonymous mode pins it on (apply_vote_privacy).
create or replace function public.set_vote_privacy(p_comparison_id uuid, p_private boolean)
returns void
language sql
security definer
set search_path = public
as $$
  update public.votes set is_private = p_private
  where user_id = auth.uid() and comparison_id = p_comparison_id;
$$;
revoke all on function public.set_vote_privacy(uuid, boolean) from public, anon;
grant execute on function public.set_vote_privacy(uuid, boolean) to authenticated;
