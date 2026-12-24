-- "Report a problem" in Settings: a report about the app, not about content.
-- The legal pages have pointed people at it since before it existed.
alter table public.reports drop constraint if exists reports_target_type_check;
alter table public.reports add constraint reports_target_type_check
  check (target_type in ('comment', 'comparison', 'profile', 'option', 'app'));
