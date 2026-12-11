-- Prediction (Debate Types.dc.html, section 05). Picks lock at expires_at.
-- The creator then settles what actually happened (or voids it). Right
-- pickers earn points (more for calling an upset), a streak and a reveal.
-- Voters can report a wrong result for 48 hours.

alter table public.comparisons drop constraint comparisons_correct_side_check;
alter table public.comparisons add constraint comparisons_correct_side_check
  check (correct_side is null or correct_side in ('a','b','c','d','e','f','g','h'));
alter table public.comparisons
  add column if not exists settled_at timestamptz,
  add column if not exists result_void boolean not null default false;

alter table public.result_reveals drop constraint result_reveals_kind_check;
alter table public.result_reveals add constraint result_reveals_kind_check
  check (kind in ('called','missed','majority','minority','tie','creator','predicted','mispredicted','void'));
alter table public.result_reveals add column if not exists points int;

alter table public.profiles
  add column if not exists predict_points int not null default 0,
  add column if not exists predict_streak int not null default 0,
  add column if not exists predict_best_streak int not null default 0,
  add column if not exists predict_total int not null default 0,
  add column if not exists predict_correct int not null default 0;

alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check check (type in (
  'like_comparison','like_card','comment_comparison','comment_card','reply_comment','follow','mention','card_view',
  'debate_result','debate_result_creator','duel_challenge_received','duel_challenge_accepted','duel_challenge_declined',
  'comment_like','debate_verified','content_removed','prediction_settle'));

create or replace function private.comparison_author(p_id uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select coalesce(c.creator_id, a.user_id)
  from public.comparisons c
  left join private.anonymous_authors a on a.comparison_id = c.id
  where c.id = p_id
$$;

-- At lock time a prediction isn't settled by the crowd: ask the creator.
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
end;
$$;

create or replace function public.settle_prediction(p_id uuid, p_option_id uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  c record;
  v_total int;
  v_res_count int := 0;
  v_side text;
  r record;
  v_correct boolean;
  v_points int;
  v_streak int;
begin
  select id, post_type, expires_at, settled_at into c from public.comparisons where id = p_id for update;
  if c.id is null or c.post_type <> 'prediction' then raise exception 'Not a prediction'; end if;
  if private.comparison_author(p_id) is distinct from auth.uid() then raise exception 'Only the creator can settle this'; end if;
  if c.expires_at is null or c.expires_at > now() then raise exception 'Picks are still open'; end if;
  if c.settled_at is not null then raise exception 'Already settled'; end if;

  select coalesce(sum(vote_count), 0) into v_total from public.comparison_options where comparison_id = p_id;

  if p_option_id is null then
    update public.comparisons set settled_at = now(), result_void = true where id = p_id;
    insert into public.result_reveals (user_id, comparison_id, kind, my_option_id, total_votes)
    select v.user_id, p_id, 'void', v.option_id, v_total from public.votes v where v.comparison_id = p_id
    on conflict (user_id, comparison_id) do nothing;
  else
    select side, vote_count into v_side, v_res_count from public.comparison_options where id = p_option_id and comparison_id = p_id;
    if v_side is null then raise exception 'That option is not on this prediction'; end if;
    update public.comparisons set settled_at = now(), correct_side = v_side where id = p_id;

    for r in
      select v.user_id, v.option_id, o.vote_count from public.votes v
      join public.comparison_options o on o.id = v.option_id
      where v.comparison_id = p_id
    loop
      v_correct := r.option_id = p_option_id;
      -- 100 for being right, up to +100 more for seeing an upset coming.
      v_points := case when v_correct then 100 + round(100 * (1 - v_res_count::numeric / greatest(v_total, 1)))::int else 0 end;
      update public.profiles set
        predict_total = predict_total + 1,
        predict_correct = predict_correct + v_correct::int,
        predict_points = predict_points + v_points,
        predict_streak = case when v_correct then predict_streak + 1 else 0 end,
        predict_best_streak = greatest(predict_best_streak, case when v_correct then predict_streak + 1 else 0 end)
      where id = r.user_id
      returning predict_streak into v_streak;

      insert into public.result_reveals (user_id, comparison_id, kind, my_option_id, called_option_id, winner_option_id, my_pct, winner_pct, total_votes, streak, points)
      values (
        r.user_id, p_id, case when v_correct then 'predicted' else 'mispredicted' end, r.option_id, r.option_id, p_option_id,
        case when v_total > 0 then round(r.vote_count * 100.0 / v_total) end,
        case when v_total > 0 then round(v_res_count * 100.0 / v_total) end,
        v_total, v_streak, v_points
      )
      on conflict (user_id, comparison_id) do nothing;
    end loop;
  end if;

  insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
  select distinct v.user_id, null::uuid, 'debate_result', 'comparison', p_id
  from public.votes v where v.comparison_id = p_id and v.user_id is distinct from auth.uid();
end;
$$;
revoke all on function public.settle_prediction(uuid, uuid) from public, anon;
grant execute on function public.settle_prediction(uuid, uuid) to authenticated;

create table if not exists public.prediction_reports (
  user_id uuid not null references public.profiles(id) on delete cascade,
  comparison_id uuid not null references public.comparisons(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comparison_id)
);
alter table public.prediction_reports enable row level security;
create policy "see own reports" on public.prediction_reports for select to authenticated using (user_id = auth.uid());
create policy "report within 48h if you picked" on public.prediction_reports for insert to authenticated with check (
  user_id = auth.uid()
  and exists (select 1 from public.comparisons c where c.id = comparison_id and c.settled_at > now() - interval '48 hours' and not c.result_void)
  and exists (select 1 from public.votes v where v.user_id = auth.uid() and v.comparison_id = prediction_reports.comparison_id)
);

create or replace function public.prediction_report_count(p_id uuid)
returns int language sql stable security definer set search_path = '' as $$
  select count(*)::int from public.prediction_reports where comparison_id = p_id
$$;
grant execute on function public.prediction_report_count(uuid) to anon, authenticated;

create or replace function public.prediction_leaderboard(p_limit int default 20)
returns table (user_id uuid, username text, avatar_url text, points int, accuracy int, total int, streak int)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, coalesce(p.profile_photo_url, p.avatar_url), p.predict_points,
         round(p.predict_correct * 100.0 / greatest(p.predict_total, 1))::int, p.predict_total, p.predict_streak
  from public.profiles p
  where p.predict_total > 0 and p.deactivated_at is null
  order by p.predict_points desc, p.predict_correct desc
  limit least(greatest(p_limit, 1), 100)
$$;
grant execute on function public.prediction_leaderboard(int) to anon, authenticated;
