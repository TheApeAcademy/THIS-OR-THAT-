-- Photo matcher runs every 3 minutes while there's anything in photo_queue
-- (5 debates a run -> ~100/hour). Skipped on databases without pg_cron
-- (local tests) or without the push config the call needs.
do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron') then
    return;
  end if;
  if to_regclass('private.push_config') is null then
    return;
  end if;
  perform cron.unschedule(jobid) from cron.job where jobname = 'tot-stock-photos';
  perform cron.schedule('tot-stock-photos', '*/3 * * * *', $job$
    select net.http_post(
      url := regexp_replace(c.moderate_url, 'moderate-text$', 'backfill-stock-images'),
      body := '{}'::jsonb,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret),
      timeout_milliseconds := 150000)
    from private.push_config c
    where exists (select 1 from public.photo_queue(1))
  $job$);
end $$;
