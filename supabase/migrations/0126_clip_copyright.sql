-- Copyright on clips (Sports.dc.html: Report copyright, Clip removed).
-- Anyone can report a clip; an admin takes it down. The option keeps its
-- votes but loses the clip and shows "Clip removed for copyright". Three
-- takedowns pause posting clips for 30 days.

alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('comment', 'comparison', 'profile', 'option'));
alter table public.reports drop constraint if exists reports_reason_check;
alter table public.reports add constraint reports_reason_check
  check (reason in ('spam', 'harassment', 'inappropriate', 'misinformation', 'other', 'copyright'));

alter table public.comparison_options add column if not exists media_removed_at timestamptz;
alter table public.profiles
  add column if not exists clip_takedowns int not null default 0,
  add column if not exists clips_paused_until timestamptz;

create or replace function public.admin_take_down_clip(p_option_id uuid)
returns void language plpgsql security definer set search_path = public, private as $$
declare
  v_comparison uuid;
  v_author uuid;
  v_count int;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'Admin only';
  end if;
  update public.comparison_options
    set media_url = null, media_type = null, media_removed_at = now()
    where id = p_option_id and media_url is not null
    returning comparison_id into v_comparison;
  if v_comparison is null then return; end if;

  v_author := private.comparison_author(v_comparison);
  if v_author is not null then
    update public.profiles set
      clip_takedowns = clip_takedowns + 1,
      clips_paused_until = case when clip_takedowns + 1 >= 3 then now() + interval '30 days' else clips_paused_until end
    where id = v_author
    returning clip_takedowns into v_count;
    insert into public.notifications (recipient_id, actor_id, type, entity_type, entity_id)
    values (v_author, null::uuid, 'content_removed', 'comparison', v_comparison);
  end if;

  update public.reports set status = 'resolved', resolved_at = now(), resolved_by = auth.uid()
  where target_type = 'option' and target_id = p_option_id and status = 'open';
  insert into public.admin_actions (admin_id, action_type, target_type, target_id, reason)
  values (auth.uid(), 'take_down_clip', 'option', p_option_id, 'copyright');
end;
$$;
revoke all on function public.admin_take_down_clip(uuid) from public, anon;
grant execute on function public.admin_take_down_clip(uuid) to authenticated;

-- Paused accounts can't add clips.
create or replace function private.check_clip_pause()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.media_url is not null and exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.clips_paused_until > now()
  ) then
    raise exception 'Posting clips is paused on your account after copyright takedowns';
  end if;
  return new;
end;
$$;
drop trigger if exists options_clip_pause on public.comparison_options;
create trigger options_clip_pause before insert on public.comparison_options
  for each row execute function private.check_clip_pause();
