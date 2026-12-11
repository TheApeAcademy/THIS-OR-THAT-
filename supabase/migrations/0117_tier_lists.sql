-- Tier lists (Debate Types.dc.html, section 03): up to 20 items, each voter
-- places every item in a tier; results combine everyone into a crowd tier
-- list. Submitting also records a normal vote (on your top item) so the
-- poll counts as voted everywhere else (feed, streaks, counts).

alter table public.comparison_options drop constraint comparison_options_side_check;
alter table public.comparison_options add constraint comparison_options_side_check check (side ~ '^[a-t]$');

create table if not exists public.tier_votes (
  user_id uuid not null references public.profiles(id) on delete cascade,
  comparison_id uuid not null references public.comparisons(id) on delete cascade,
  option_id uuid not null references public.comparison_options(id) on delete cascade,
  tier smallint not null check (tier between 0 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, option_id)
);
create index if not exists tier_votes_comparison_idx on public.tier_votes (comparison_id);
alter table public.tier_votes enable row level security;
create policy "see own tier votes" on public.tier_votes for select to authenticated using (user_id = auth.uid());

create or replace function public.submit_tier_list(p_id uuid, p_option_ids uuid[], p_tiers int[])
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  c record;
  v_n int;
  v_tiers int;
  v_top uuid;
begin
  if v_uid is null then raise exception 'Log in to rank'; end if;
  select id, post_type, status, expires_at, type_meta into c from public.comparisons where id = p_id;
  if c.id is null or c.post_type <> 'tier_list' or c.status <> 'active' then raise exception 'Not a tier list'; end if;
  if c.expires_at is not null and c.expires_at <= now() then raise exception 'This poll has closed'; end if;
  if exists (select 1 from public.blocks b join public.comparisons cc on cc.id = p_id
             where (b.blocker_id = cc.creator_id and b.blocked_id = v_uid)) then
    raise exception 'You can''t rank this one';
  end if;

  select count(*) into v_n from public.comparison_options where comparison_id = p_id;
  v_tiers := coalesce(jsonb_array_length(c.type_meta->'tiers'), 5);
  if coalesce(array_length(p_option_ids, 1), 0) <> v_n or coalesce(array_length(p_tiers, 1), 0) <> v_n then
    raise exception 'Place every item';
  end if;
  if (select count(distinct x) from unnest(p_option_ids) x) <> v_n
     or exists (select 1 from unnest(p_option_ids) x where x not in (select id from public.comparison_options where comparison_id = p_id)) then
    raise exception 'Unknown item';
  end if;
  if exists (select 1 from unnest(p_tiers) t where t < 0 or t >= v_tiers) then raise exception 'Unknown tier'; end if;

  delete from public.tier_votes where user_id = v_uid and comparison_id = p_id;
  insert into public.tier_votes (user_id, comparison_id, option_id, tier)
  select v_uid, p_id, o, t from unnest(p_option_ids, p_tiers) as u(o, t);

  select o into v_top from unnest(p_option_ids, p_tiers) with ordinality as u(o, t, i) order by t, i limit 1;
  if not exists (select 1 from public.votes where user_id = v_uid and comparison_id = p_id) then
    insert into public.votes (user_id, comparison_id, option_id) values (v_uid, p_id, v_top);
  end if;
  return v_top;
end;
$$;
revoke all on function public.submit_tier_list(uuid, uuid[], int[]) from public, anon;
grant execute on function public.submit_tier_list(uuid, uuid[], int[]) to authenticated;

create or replace function public.tier_list_results(p_id uuid)
returns table (option_id uuid, avg_tier numeric, lists int, my_tier smallint)
language sql stable security definer set search_path = '' as $$
  select o.id,
         round(avg(t.tier)::numeric, 2),
         count(t.user_id)::int,
         (select m.tier from public.tier_votes m where m.user_id = auth.uid() and m.option_id = o.id)
  from public.comparison_options o
  join public.comparisons c on c.id = o.comparison_id and c.status = 'active'
  left join public.tier_votes t on t.option_id = o.id
  where o.comparison_id = p_id
  group by o.id
$$;
grant execute on function public.tier_list_results(uuid) to anon, authenticated;
