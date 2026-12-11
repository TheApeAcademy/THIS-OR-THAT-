-- New debate types (Debate Types.dc.html): Yes/No, Agree scale, Tier list,
-- Bracket, Prediction. Each reuses comparisons + options + votes; extra
-- per-type settings live in type_meta:
--   yes_no:     {"variant": "have_you_ever"}  (answers forced private)
--   scale:      {"left": "Strongly disagree", "right": "Strongly agree"}
--   tier_list:  {"tiers": ["S","A","B","C","D"]}
--   prediction: {"result_at": iso}            (settled by the creator)
--   bracket matches: {"bracket_id", "round", "match", "seeds": [n, n]}
alter table public.comparisons drop constraint comparisons_post_type_check;
alter table public.comparisons add constraint comparisons_post_type_check
  check (post_type in ('this_or_that','multi_choice','ranked_choice','hot_take','yes_no','scale','tier_list','bracket','prediction'));

alter table public.comparisons add column if not exists type_meta jsonb not null default '{}'::jsonb;
alter table public.comparisons add constraint comparisons_type_meta_size check (pg_column_size(type_meta) < 4096);

-- "Have you ever…" answers never show on a profile.
create or replace function private.force_private_confession()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (
    select 1 from public.comparisons c
    where c.id = new.comparison_id and c.type_meta->>'variant' = 'have_you_ever'
  ) then
    new.is_private := true;
  end if;
  return new;
end $$;

drop trigger if exists votes_force_private_confession on public.votes;
create trigger votes_force_private_confession
  before insert or update on public.votes
  for each row execute function private.force_private_confession();
