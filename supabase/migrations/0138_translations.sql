-- Translations of debates and comments, made on demand by the
-- translate-content edge function and shared by every reader of that language.
-- Only the service role reads or writes this: the function first loads the
-- original as the reader, so nobody gets a translation of something they
-- can't see.
create table if not exists public.content_translations (
  kind text not null check (kind in ('debate', 'comment', 'card_comment', 'group_post', 'group_comment')),
  item_id uuid not null,
  lang text not null check (lang ~ '^[a-z]{2,3}$'),
  source_lang text not null,
  -- Hash of the original, so an edited post is translated again.
  source_hash text not null,
  texts jsonb not null check (pg_column_size(texts) < 32768),
  requested_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (kind, item_id, lang)
);
create index if not exists content_translations_requested_idx on public.content_translations (requested_by, created_at);
alter table public.content_translations enable row level security;
revoke all on public.content_translations from anon, authenticated;
grant all on public.content_translations to service_role;

-- Deleting something deletes its translations too.
create or replace function private.drop_translations()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.content_translations where kind = tg_argv[0] and item_id = old.id;
  return null;
end $$;

drop trigger if exists drop_translations on public.comparisons;
create trigger drop_translations after delete on public.comparisons for each row execute function private.drop_translations('debate');
drop trigger if exists drop_translations on public.comments;
create trigger drop_translations after delete on public.comments for each row execute function private.drop_translations('comment');
drop trigger if exists drop_translations on public.card_comments;
create trigger drop_translations after delete on public.card_comments for each row execute function private.drop_translations('card_comment');
drop trigger if exists drop_translations on public.group_posts;
create trigger drop_translations after delete on public.group_posts for each row execute function private.drop_translations('group_post');
drop trigger if exists drop_translations on public.group_post_comments;
create trigger drop_translations after delete on public.group_post_comments for each row execute function private.drop_translations('group_comment');
