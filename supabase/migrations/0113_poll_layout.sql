-- Poll Layouts.dc.html: the feed picks a layout from the option count
-- ("auto"), and the creator can override it in Create. Mosaic is only
-- offered when every option has a photo; the client falls back to auto
-- if that stops being true (e.g. a photo is removed by moderation).
alter table public.comparisons
  add column if not exists poll_layout text not null default 'auto'
  constraint comparisons_poll_layout_check check (poll_layout in ('auto', 'grid', 'mosaic', 'carousel', 'bars'));
