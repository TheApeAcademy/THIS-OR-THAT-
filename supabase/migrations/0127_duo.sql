-- Together mode: the Duo test (Together Mode.dc.html). Two people answer the
-- same 10 debates blind, then see one shared result: agreement %, clashes,
-- matches, and a private thread to fight about it.

create table if not exists public.duo_packs (
  slug text primary key,
  name text not null,
  sub text not null,
  sort int not null default 0,
  hot boolean not null default false
);
create table if not exists public.duo_pack_items (
  pack text not null references public.duo_packs(slug) on delete cascade,
  comparison_id uuid not null references public.comparisons(id) on delete cascade,
  position int not null,
  primary key (pack, comparison_id)
);
alter table public.duo_packs enable row level security;
alter table public.duo_pack_items enable row level security;
create policy "packs are public" on public.duo_packs for select using (true);
create policy "pack items are public" on public.duo_pack_items for select using (true);

create table if not exists public.duo_tests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default substr(md5(gen_random_uuid()::text), 1, 8),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  partner_id uuid references public.profiles(id) on delete set null,
  pack text not null,
  comparison_ids uuid[] not null check (cardinality(comparison_ids) = 10),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '7 days',
  check (partner_id is distinct from creator_id)
);
create index if not exists duo_tests_creator on public.duo_tests (creator_id, created_at desc);
create index if not exists duo_tests_partner on public.duo_tests (partner_id, created_at desc);
alter table public.duo_tests enable row level security;
create policy "members see their duo tests" on public.duo_tests for select to authenticated
  using (auth.uid() = creator_id or auth.uid() = partner_id);

create table if not exists public.duo_answers (
  test_id uuid not null references public.duo_tests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  comparison_id uuid not null references public.comparisons(id) on delete cascade,
  option_id uuid not null references public.comparison_options(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (test_id, user_id, comparison_id)
);
alter table public.duo_answers enable row level security;
-- Blind: you only ever read your own rows; the shared result comes from duo_state().
create policy "see own duo answers" on public.duo_answers for select to authenticated using (user_id = auth.uid());

create table if not exists public.duo_messages (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.duo_tests(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 500),
  created_at timestamptz not null default now()
);
create index if not exists duo_messages_test on public.duo_messages (test_id, created_at);
alter table public.duo_messages enable row level security;
create policy "members read the thread" on public.duo_messages for select to authenticated using (
  exists (select 1 from public.duo_tests t where t.id = test_id and auth.uid() in (t.creator_id, t.partner_id)));
create policy "members write to the thread" on public.duo_messages for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.duo_tests t where t.id = test_id and t.partner_id is not null and auth.uid() in (t.creator_id, t.partner_id)));

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'like_comparison','like_card','comment_comparison','comment_card','reply_comment','follow','mention','card_view',
  'debate_result','debate_result_creator','duel_challenge_received','duel_challenge_accepted','duel_challenge_declined',
  'comment_like','debate_verified','content_removed','prediction_settle','poll_live',
  'duo_joined','duo_ready','duo_nudge'));
alter table public.notifications drop constraint notifications_entity_type_check;
alter table public.notifications add constraint notifications_entity_type_check
  check (entity_type in ('comparison', 'card', 'comment', 'card_comment', 'duel_challenge', 'duo'));

-- Debates a pack can use: live, public, safe, two-sided.
create or replace function private.duo_ok(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.comparisons c
    where c.id = p_id and c.status = 'active' and c.visibility = 'public' and not c.sensitive_content
      and (c.expires_at is null or c.expires_at > now()) and c.correct_side is null
      and (select count(*) from public.comparison_options o where o.comparison_id = c.id) between 2 and 4)
$$;

create or replace function public.duo_create(p_pack text, p_ids uuid[] default null)
returns text language plpgsql security definer set search_path = public, private as $$
declare
  v_ids uuid[];
  v_code text;
begin
  if auth.uid() is null then raise exception 'Log in to start a Duo test'; end if;
  if (select count(*) from public.duo_tests where creator_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'That''s a lot of Duo tests today. Try again tomorrow';
  end if;
  if p_pack = 'custom' then
    select array_agg(x) into v_ids from (select distinct unnest(p_ids) x) s where private.duo_ok(x);
    if coalesce(cardinality(v_ids), 0) <> 10 then raise exception 'Pick 10 live debates'; end if;
  elsif p_pack = 'random' then
    select array_agg(id) into v_ids from (
      select c.id from public.comparisons c
      where c.post_type in ('this_or_that', 'yes_no') and private.duo_ok(c.id)
      order by c.trending_since is not null desc, c.vote_count desc, random()
      limit 40) s
    where true;
    select array_agg(x) into v_ids from (select x from unnest(v_ids) x order by random() limit 10) s;
  else
    select array_agg(i.comparison_id order by i.position) into v_ids
    from public.duo_pack_items i where i.pack = p_pack and private.duo_ok(i.comparison_id);
    v_ids := v_ids[1:10];
  end if;
  if coalesce(cardinality(v_ids), 0) <> 10 then raise exception 'This pack isn''t ready yet. Try another'; end if;
  insert into public.duo_tests (creator_id, pack, comparison_ids) values (auth.uid(), p_pack, v_ids) returning code into v_code;
  return v_code;
end;
$$;
grant execute on function public.duo_create(text, uuid[]) to authenticated;

-- What the invite page shows, to anyone with the link.
create or replace function public.duo_invite(p_code text)
returns table (test_id uuid, pack text, pack_name text, creator_username text, creator_avatar text,
               has_partner boolean, is_member boolean, expired boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.pack, coalesce(p.name, case t.pack when 'random' then 'Random 10' when 'custom' then 'Handpicked' else t.pack end),
         pr.username, coalesce(pr.profile_photo_url, pr.avatar_url),
         t.partner_id is not null, auth.uid() in (t.creator_id, t.partner_id), t.expires_at < now()
  from public.duo_tests t
  join public.profiles pr on pr.id = t.creator_id
  left join public.duo_packs p on p.slug = t.pack
  where t.code = p_code
$$;
grant execute on function public.duo_invite(text) to anon, authenticated;

create or replace function public.duo_join(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  t record;
begin
  if auth.uid() is null then raise exception 'Log in to join'; end if;
  select * into t from public.duo_tests where code = p_code for update;
  if t.id is null then raise exception 'That Duo test doesn''t exist'; end if;
  if auth.uid() in (t.creator_id, t.partner_id) then return t.id; end if;
  if t.partner_id is not null then raise exception 'This Duo test already has two people'; end if;
  if t.expires_at < now() then raise exception 'This Duo test link has expired'; end if;
  update public.duo_tests set partner_id = auth.uid() where id = t.id;
  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  values (t.creator_id, auth.uid(), 'duo_joined', 'duo', t.id);
  return t.id;
end;
$$;
grant execute on function public.duo_join(text) to authenticated;

create or replace function public.duo_answer(p_test uuid, p_comparison uuid, p_option uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t record;
  v_mine int;
  v_theirs int;
  v_other uuid;
begin
  select * into t from public.duo_tests where id = p_test;
  if t.id is null or auth.uid() not in (t.creator_id, coalesce(t.partner_id, t.creator_id)) then raise exception 'Not your Duo test'; end if;
  if not (p_comparison = any(t.comparison_ids)) then raise exception 'That debate isn''t in this test'; end if;
  if not exists (select 1 from public.comparison_options where id = p_option and comparison_id = p_comparison) then
    raise exception 'That option isn''t on this debate';
  end if;
  insert into public.duo_answers (test_id, user_id, comparison_id, option_id) values (p_test, auth.uid(), p_comparison, p_option)
  on conflict (test_id, user_id, comparison_id) do update set option_id = excluded.option_id, created_at = now();
  -- It's a real vote too (first pick only, like the feed).
  insert into public.votes (user_id, comparison_id, option_id) values (auth.uid(), p_comparison, p_option)
  on conflict (user_id, comparison_id) do nothing;

  -- Both done: tell both.
  v_other := case when auth.uid() = t.creator_id then t.partner_id else t.creator_id end;
  if v_other is null then return; end if;
  select count(*) into v_mine from public.duo_answers where test_id = p_test and user_id = auth.uid();
  select count(*) into v_theirs from public.duo_answers where test_id = p_test and user_id = v_other;
  if v_mine = 10 and v_theirs = 10 and not exists (
    select 1 from public.notifications where type = 'duo_ready' and entity_id = p_test) then
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
    values (v_other, auth.uid(), 'duo_ready', 'duo', p_test), (auth.uid(), v_other, 'duo_ready', 'duo', p_test);
  end if;
end;
$$;
grant execute on function public.duo_answer(uuid, uuid, uuid) to authenticated;

-- Everything a member's page needs. Partner picks only once both are done.
create or replace function public.duo_state(p_test uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  t record;
  v_other uuid;
  v_mine int;
  v_theirs int;
  v_done boolean;
begin
  select * into t from public.duo_tests where id = p_test;
  if t.id is null or auth.uid() not in (t.creator_id, coalesce(t.partner_id, t.creator_id)) then return null; end if;
  v_other := case when auth.uid() = t.creator_id then t.partner_id else t.creator_id end;
  select count(*) into v_mine from public.duo_answers where test_id = p_test and user_id = auth.uid();
  select count(*) into v_theirs from public.duo_answers where test_id = p_test and user_id = v_other;
  v_done := v_other is not null and v_mine = 10 and v_theirs = 10;
  return jsonb_build_object(
    'id', t.id, 'code', t.code, 'pack', t.pack,
    'pack_name', coalesce((select name from public.duo_packs where slug = t.pack), case t.pack when 'random' then 'Random 10' else 'Handpicked' end),
    'comparison_ids', to_jsonb(t.comparison_ids),
    'expires_at', t.expires_at,
    'me', (select jsonb_build_object('id', p.id, 'username', p.username, 'avatar', coalesce(p.profile_photo_url, p.avatar_url)) from public.profiles p where p.id = auth.uid()),
    'partner', (select jsonb_build_object('id', p.id, 'username', p.username, 'avatar', coalesce(p.profile_photo_url, p.avatar_url)) from public.profiles p where p.id = v_other),
    'my_count', v_mine, 'partner_count', v_theirs, 'done', v_done,
    'my_answers', (select coalesce(jsonb_object_agg(comparison_id, option_id), '{}'::jsonb) from public.duo_answers where test_id = p_test and user_id = auth.uid()),
    'partner_answers', case when v_done then
      (select coalesce(jsonb_object_agg(comparison_id, option_id), '{}'::jsonb) from public.duo_answers where test_id = p_test and user_id = v_other)
      else null end
  );
end;
$$;
grant execute on function public.duo_state(uuid) to authenticated;

create or replace function public.duo_nudge(p_test uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t record;
  v_other uuid;
begin
  select * into t from public.duo_tests where id = p_test;
  if t.id is null or auth.uid() not in (t.creator_id, coalesce(t.partner_id, t.creator_id)) then raise exception 'Not your Duo test'; end if;
  v_other := case when auth.uid() = t.creator_id then t.partner_id else t.creator_id end;
  if v_other is null then raise exception 'Nobody has joined yet. Send them the link'; end if;
  if exists (select 1 from public.notifications where type = 'duo_nudge' and entity_id = p_test and recipient_id = v_other
             and created_at > now() - interval '6 hours') then
    raise exception 'Already nudged. Give them a few hours';
  end if;
  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id) values (v_other, auth.uid(), 'duo_nudge', 'duo', p_test);
end;
$$;
grant execute on function public.duo_nudge(uuid) to authenticated;

-- Packs. Couples, Besties and Lagos vs London are written for the Duo test
-- (posted by the house account, so they also live in the feed); Food fights
-- is the 10 most-voted food debates; Random 10 is picked at start.
insert into public.duo_packs (slug, name, sub, sort, hot) values
  ('couples', 'Couples', '10 debates · spicy', 1, true),
  ('besties', 'Besties', '10 debates', 2, false),
  ('food', 'Food fights', '10 debates', 3, false),
  ('lagos_london', 'Lagos vs London', '10 debates', 4, false)
on conflict (slug) do nothing;

do $$
declare
  v_house uuid := 'b07596da-9f12-49ea-9ea3-4665bbe2bfad';
  v_life uuid := (select id from public.categories where slug = 'life');
  v_travel uuid := (select id from public.categories where slug = 'travel');
  r record;
  v_id uuid;
  i int;
begin
  if not exists (select 1 from public.profiles where id = v_house) then return; end if;
  if exists (select 1 from public.duo_pack_items where pack in ('couples', 'besties', 'lagos_london')) then return; end if;
  i := 0;
  for r in select * from (values
    ('couples', 'Splitting the bill on a first date?', 'Split it', 'They pay', 'this_or_that'),
    ('couples', 'Who should text first after a date?', 'Me', 'Them', 'this_or_that'),
    ('couples', 'Share your phone password with your partner?', 'Yes', 'No', 'yes_no'),
    ('couples', 'Perfect date night?', 'Night out', 'Netflix in', 'this_or_that'),
    ('couples', 'Couple''s holiday?', 'Beach', 'City break', 'this_or_that'),
    ('couples', 'Okay for your partner to stay friends with an ex?', 'Yes', 'No', 'yes_no'),
    ('couples', 'Who plans the dates?', 'Whoever asked', 'Take turns', 'this_or_that'),
    ('couples', 'Money after marriage?', 'Joint account', 'Separate accounts', 'this_or_that'),
    ('couples', 'Public display of affection?', 'Love it', 'Keep it private', 'this_or_that'),
    ('couples', 'Love language?', 'Words', 'Actions', 'this_or_that'),
    ('besties', 'Bestie cancels plans last minute?', 'Let it slide', 'Call them out', 'this_or_that'),
    ('besties', 'In the group chat?', 'Voice notes', 'Texts', 'this_or_that'),
    ('besties', 'You find out your friend''s partner is cheating?', 'Tell them', 'Stay out of it', 'this_or_that'),
    ('besties', 'Birthday plans?', 'Big party', 'Small dinner', 'this_or_that'),
    ('besties', 'Borrowing your bestie''s clothes?', 'Always', 'Never', 'this_or_that'),
    ('besties', 'Trip with friends?', 'Plan everything', 'Wing it', 'this_or_that'),
    ('besties', '"We should hang out soon"?', 'Set a date now', 'Leave it vague', 'this_or_that'),
    ('besties', 'Share live location with friends?', 'Always on', 'Never', 'this_or_that'),
    ('besties', 'Friend is running 30 minutes late?', 'Wait', 'Leave', 'this_or_that'),
    ('besties', 'Best night in?', 'Games night', 'Movie night', 'this_or_that'),
    ('lagos_london', 'Christmas in?', 'Lagos', 'London', 'this_or_that'),
    ('lagos_london', 'Getting around?', 'Danfo', 'The Tube', 'this_or_that'),
    ('lagos_london', 'Saturday plans?', 'Owambe', 'House party', 'this_or_that'),
    ('lagos_london', 'Late-night food?', 'Suya', 'Nando''s', 'this_or_that'),
    ('lagos_london', 'Which is worse?', 'Lagos traffic', 'London rain', 'this_or_that'),
    ('lagos_london', 'Japa or stay?', 'Japa', 'Stay', 'this_or_that'),
    ('lagos_london', 'Night out in?', 'Lekki', 'Shoreditch', 'this_or_that'),
    ('lagos_london', 'Detty December or New Year''s Eve?', 'Detty December in Lagos', 'NYE in London', 'this_or_that'),
    ('lagos_london', 'Cheap and cheerful?', 'Buka', 'Chippy', 'this_or_that'),
    ('lagos_london', 'Best clubs for Afrobeats?', 'Lagos', 'London', 'this_or_that')
  ) as v(pack, prompt, a, b, ptype)
  loop
    i := i + 1;
    insert into public.comparisons (creator_id, prompt, post_type, category_id, visibility)
    values (v_house, r.prompt, r.ptype, case when r.pack = 'lagos_london' then v_travel else v_life end, 'public')
    returning id into v_id;
    insert into public.comparison_options (comparison_id, side, label) values (v_id, 'a', r.a), (v_id, 'b', r.b);
    insert into public.duo_pack_items (pack, comparison_id, position) values (r.pack, v_id, i);
  end loop;

  insert into public.duo_pack_items (pack, comparison_id, position)
  select 'food', c.id, row_number() over (order by c.vote_count desc)
  from public.comparisons c join public.categories cat on cat.id = c.category_id
  where cat.slug = 'food' and c.post_type in ('this_or_that', 'yes_no') and private.duo_ok(c.id)
  order by c.vote_count desc
  limit 10;
end $$;
