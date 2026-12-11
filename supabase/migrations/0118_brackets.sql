-- Brackets (Debate Types.dc.html, section 04): 8 or 16 contenders, each
-- matchup a normal two-option comparison (post_type 'bracket') with a round
-- kicker. Rounds run on a timer; when every match in a round has settled,
-- winners advance (ties go to the better seed) until one is crowned.

create table if not exists public.brackets (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 3 and 120),
  size int not null check (size in (8, 16)),
  round_hours int not null check (round_hours in (6, 24, 48)),
  category_id uuid references public.categories(id),
  current_round int not null default 1,
  status text not null default 'live' check (status in ('live', 'done')),
  champion_seed int,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.brackets enable row level security;
create policy "brackets are public" on public.brackets for select using (true);

create table if not exists public.bracket_contenders (
  bracket_id uuid not null references public.brackets(id) on delete cascade,
  seed int not null check (seed between 1 and 16),
  label text not null check (char_length(btrim(label)) between 1 and 60),
  image_url text,
  primary key (bracket_id, seed)
);
alter table public.bracket_contenders enable row level security;
create policy "contenders are public" on public.bracket_contenders for select using (true);

alter table public.comparisons add column if not exists bracket_id uuid references public.brackets(id) on delete cascade;
create index if not exists comparisons_bracket_idx on public.comparisons (bracket_id) where bracket_id is not null;

create or replace function private.bracket_round_name(p_size int, p_round int)
returns text language sql immutable as $$
  select case (p_size / (2 ^ (p_round - 1))::int)
    when 16 then 'Round of 16' when 8 then 'Quarters' when 4 then 'Semis' when 2 then 'Final' else 'Round ' || p_round end
$$;

-- Creates one round's matches from an ordered list of seeds (pairs).
create or replace function private.create_bracket_round(p_bracket uuid, p_round int, p_seeds int[])
returns void language plpgsql security definer set search_path = public, private as $$
declare
  b record;
  v_matches int := array_length(p_seeds, 1) / 2;
  i int;
  v_cid uuid;
  s1 int; s2 int;
begin
  select * into b from public.brackets where id = p_bracket;
  for i in 1..v_matches loop
    s1 := p_seeds[2 * i - 1];
    s2 := p_seeds[2 * i];
    insert into public.comparisons (creator_id, prompt, post_type, category_id, expires_at, bracket_id, type_meta)
    values (
      b.creator_id, b.title, 'bracket', b.category_id, now() + make_interval(hours => b.round_hours), b.id,
      jsonb_build_object('bracketId', b.id, 'round', p_round, 'roundName', private.bracket_round_name(b.size, p_round),
                         'match', i, 'matchesInRound', v_matches, 'seeds', jsonb_build_array(s1, s2))
    )
    returning id into v_cid;
    insert into public.comparison_options (comparison_id, side, label, image_url)
    select v_cid, x.side, c.label, c.image_url
    from (values ('a', s1), ('b', s2)) x(side, seed)
    join public.bracket_contenders c on c.bracket_id = b.id and c.seed = x.seed;
  end loop;
  update public.brackets set current_round = p_round where id = b.id;
end;
$$;

create or replace function public.create_bracket(
  p_title text, p_size int, p_round_hours int, p_labels text[], p_images text[], p_category_id uuid, p_shuffle boolean
) returns uuid language plpgsql security definer set search_path = public, private as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_order int[];
  v_pairs int[];
begin
  if v_uid is null then raise exception 'Log in to start a bracket'; end if;
  if p_size not in (8, 16) or coalesce(array_length(p_labels, 1), 0) <> p_size then raise exception 'A bracket needs exactly 8 or 16 contenders'; end if;
  if (select count(*) from public.brackets where creator_id = v_uid and created_at > now() - interval '1 day') >= 3 then
    raise exception 'You can start 3 brackets a day';
  end if;
  if (select count(distinct lower(btrim(l))) from unnest(p_labels) l) <> p_size then raise exception 'Contenders must be different'; end if;
  -- Photos must be the creator's own uploads.
  if exists (
    select 1 from unnest(coalesce(p_images, '{}'::text[])) u
    where u is not null and u <> '' and u not like '%/storage/v1/object/public/comparison-images/' || v_uid || '/%'
  ) then raise exception 'Photo does not belong to you'; end if;

  insert into public.brackets (creator_id, title, size, round_hours, category_id)
  values (v_uid, btrim(p_title), p_size, p_round_hours, p_category_id)
  returning id into v_id;

  -- Seed order: as listed, or shuffled.
  select array_agg(n order by case when p_shuffle then random() else n end) into v_order from generate_series(1, p_size) n;
  insert into public.bracket_contenders (bracket_id, seed, label, image_url)
  select v_id, g.n, btrim(p_labels[v_order[g.n]]), nullif(p_images[v_order[g.n]], '')
  from generate_series(1, p_size) g(n);

  -- Standard pairing: 1v16, 8v9, 5v12, 4v13, 6v11, 3v14, 7v10, 2v15.
  v_pairs := case p_size
    when 16 then array[1,16, 8,9, 5,12, 4,13, 6,11, 3,14, 7,10, 2,15]
    else array[1,8, 4,5, 3,6, 2,7] end;
  perform private.create_bracket_round(v_id, 1, v_pairs);
  return v_id;
end;
$$;
revoke all on function public.create_bracket(text, int, int, text[], text[], uuid, boolean) from public, anon;
grant execute on function public.create_bracket(text, int, int, text[], text[], uuid, boolean) to authenticated;

-- Winners of a settled round, in bracket order; ties go to the better seed.
create or replace function private.advance_brackets()
returns void language plpgsql security definer set search_path = public, private as $$
declare
  b record;
  v_winners int[];
begin
  for b in select * from public.brackets where status = 'live' for update skip locked loop
    if exists (
      select 1 from public.comparisons c
      where c.bracket_id = b.id and (c.type_meta->>'round')::int = b.current_round and c.final_result_notified_at is null
    ) then continue; end if;

    select array_agg(w order by m) into v_winners from (
      select (c.type_meta->>'match')::int m,
        case
          when oa.vote_count > ob.vote_count then (c.type_meta->'seeds'->>0)::int
          when ob.vote_count > oa.vote_count then (c.type_meta->'seeds'->>1)::int
          else least((c.type_meta->'seeds'->>0)::int, (c.type_meta->'seeds'->>1)::int)
        end w
      from public.comparisons c
      join public.comparison_options oa on oa.comparison_id = c.id and oa.side = 'a'
      join public.comparison_options ob on ob.comparison_id = c.id and ob.side = 'b'
      where c.bracket_id = b.id and (c.type_meta->>'round')::int = b.current_round
    ) x;

    if v_winners is null then continue; end if;
    if array_length(v_winners, 1) = 1 then
      update public.brackets set status = 'done', champion_seed = v_winners[1], finished_at = now() where id = b.id;
    else
      perform private.create_bracket_round(b.id, b.current_round + 1, v_winners);
    end if;
  end loop;
end;
$$;

create or replace function public.sweep_expired_comparisons()
returns void language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_type text;
  v_creator uuid;
begin
  for v_id, v_type in
    select c.id, c.post_type from public.comparisons c
    where c.expires_at is not null and c.expires_at <= now() and c.final_result_notified_at is null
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
$$;
