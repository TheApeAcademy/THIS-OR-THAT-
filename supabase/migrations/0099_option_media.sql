-- Video and audio options: each option can carry a short clip alongside
-- (or instead of) its image. Clips live in their own bucket with tight
-- type/size limits; the app also caps duration at 30s client-side.

alter table public.comparison_options
  add column if not exists media_url text,
  add column if not exists media_type text check (media_type is null or media_type in ('video', 'audio'));

alter table public.comparison_options drop constraint if exists comparison_options_media_pair;
alter table public.comparison_options add constraint comparison_options_media_pair
  check ((media_url is null) = (media_type is null));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comparison-media', 'comparison-media', true, 20971520,
  array['video/mp4', 'video/webm', 'video/quicktime',
        'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/x-m4a', 'audio/wav', 'audio/webm', 'audio/ogg']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "public can view comparison media" on storage.objects;
create policy "public can view comparison media"
  on storage.objects for select
  using (bucket_id = 'comparison-media');

drop policy if exists "users upload comparison media to own folder" on storage.objects;
create policy "users upload comparison media to own folder"
  on storage.objects for insert
  with check (bucket_id = 'comparison-media' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "users delete own comparison media" on storage.objects;
create policy "users delete own comparison media"
  on storage.objects for delete
  using (bucket_id = 'comparison-media' and auth.uid()::text = (storage.foldername(name))[1]);
