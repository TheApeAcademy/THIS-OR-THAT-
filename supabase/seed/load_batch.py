"""Turn a seed batch JSON into one SQL DO block (run as postgres via the SQL editor / MCP).

python3 supabase/seed/load_batch.py batch.json <days_back> > batch.sql
- Posts as the @thisorthat house account, spread evenly over the last <days_back> days.
- No votes, no comments. Skips any debate whose topic is already live (find_topic_conflict),
  a bracket whose title is already running, and a prediction whose picks have already locked.
- Photo options get a loremflickr placeholder; the tot-stock-photos job swaps in real photos.
"""
import json, sys

HOUSE = "b07596da-9f12-49ea-9ea3-4665bbe2bfad"
rows = json.load(open(sys.argv[1]))
days = float(sys.argv[2]) if len(sys.argv) > 2 else 14
# Optional slice (start, end) so a big batch can go in several calls; timestamps stay stable.
start = int(sys.argv[3]) if len(sys.argv) > 3 else 0
end = int(sys.argv[4]) if len(sys.argv) > 4 else len(rows)
total = len(rows)
payload = json.dumps([[r["category"], r["post_type"], r["prompt"], r["options"], r.get("correct_side"), r.get("subject"), r.get("fun_fact"),
                       r.get("type_meta", {}), r.get("tags", []), r.get("photos", r["post_type"] != "hot_take"), r.get("locks")]
                      for r in rows[start:end]], ensure_ascii=False, separators=(",", ":")).replace("$seed$", "")
print(f"""do $do$
declare
  r jsonb; i int := {start}; cid uuid; bid uuid; labels text[]; tag_name text; cat uuid; ids uuid[];
  total int; inserted int := 0; skipped text[] := '{{}}'; ts timestamptz; j int;
  data jsonb := $seed${payload}$seed$::jsonb;
begin
  total := {total};
  for r in select value from jsonb_array_elements(data) loop
    labels := array(select jsonb_array_elements_text(r->3));
    select id into cat from public.categories where slug = r->>0;
    if (r->>10 is not null and (r->>10)::timestamptz <= now())
      or (r->>1 = 'bracket' and exists (select 1 from public.brackets b where b.creator_id = '{HOUSE}' and b.title = r->>2 and b.status = 'live'))
      or (r->>1 <> 'bracket' and public.find_topic_conflict(labels, r->>2, r->>1, null, nullif(r->>4,'') is not null) -> 'conflict' <> 'null'::jsonb) then
      skipped := skipped || (r->>2 || ' :: ' || array_to_string(labels, ' / '));
      i := i + 1; continue;
    end if;
    if r->>1 = 'bracket' then
      insert into public.brackets (creator_id, title, size, round_hours, category_id)
      values ('{HOUSE}', r->>2, array_length(labels, 1), 48, cat) returning id into bid;
      insert into public.bracket_contenders (bracket_id, seed, label) select bid, n, l from unnest(labels) with ordinality as u(l, n);
      perform private.create_bracket_round(bid, 1, case array_length(labels, 1)
        when 16 then array[1,16, 8,9, 5,12, 4,13, 6,11, 3,14, 7,10, 2,15] else array[1,8, 4,5, 3,6, 2,7] end);
      ids := array(select id from public.comparisons where bracket_id = bid);
    else
      ts := now() - make_interval(secs => ({days} * 86400.0) * (total - (i * 73) % total) / total) + make_interval(mins => (i * 37) % 53);
      insert into public.comparisons (creator_id, category_id, prompt, post_type, visibility, correct_side, subject, fun_fact, created_at, type_meta, expires_at)
      values ('{HOUSE}', cat, r->>2, r->>1, 'public', r->>4, r->>5, r->>6, ts, r->7, (r->>10)::timestamptz)
      returning id into cid;
      for j in 1..array_length(labels, 1) loop
        insert into public.comparison_options (comparison_id, side, label, image_url)
        values (cid, chr(96 + j), labels[j],
                case when (r->>9)::boolean then 'https://loremflickr.com/800/600/' || (r->>0) || '?lock=' || (i * 4 + j) end);
      end loop;
      ids := array[cid];
    end if;
    for tag_name in select jsonb_array_elements_text(r->8) loop
      insert into public.hashtags (tag) values (tag_name) on conflict (tag) do nothing;
      insert into public.comparison_hashtags (comparison_id, hashtag_id)
      select x, h.id from unnest(ids) x, public.hashtags h where h.tag = tag_name on conflict do nothing;
    end loop;
    inserted := inserted + 1; i := i + 1;
  end loop;
  raise notice 'inserted %, skipped %: %', inserted, coalesce(array_length(skipped,1),0), skipped;
end
$do$;""")
