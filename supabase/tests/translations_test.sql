\set ON_ERROR_STOP 1
\set QUIET 1
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-0000-0000-0000000004a1', 'tr1@test', '{"username":"tr_one"}');

-- Yes/No and Scale debates share their answers, so the question tells them apart.
do $$ begin
  assert public.topic_key_for(array['Yes','No'], 'Is it raining?', 'yes_no') <> public.topic_key_for(array['Yes','No'], 'Is it late?', 'yes_no'), 'yes/no debates collide';
  assert public.topic_key_for(array['Yes','No'], 'Is it raining?', 'yes_no') = public.topic_key_for(array['Yes','No'], 'is it raining', 'yes_no'), 'same yes/no question missed';
  assert public.topic_key_for(array['A','2','3','4','B'], 'One', 'scale') <> public.topic_key_for(array['A','2','3','4','B'], 'Two', 'scale'), 'scales collide';
  assert public.topic_key_for(array['Suya','Akara'], 'Best street food', 'bracket') is null, 'bracket matchup keyed';
end $$;

insert into public.comparisons (id, creator_id, prompt, post_type) values
  ('c0000000-0000-0000-0000-0000000004a1', '00000000-0000-0000-0000-0000000004a1', 'Is it raining?', 'yes_no');
insert into public.comparison_options (comparison_id, side, label) values
  ('c0000000-0000-0000-0000-0000000004a1', 'a', 'Yes'), ('c0000000-0000-0000-0000-0000000004a1', 'b', 'No');
do $$ begin
  assert public.find_topic_conflict(array['Yes','No'], 'Is it raining?', 'yes_no')->'conflict' <> 'null'::jsonb, 'repeat allowed';
  assert public.find_topic_conflict(array['Yes','No'], 'Is it late?', 'yes_no')->'conflict' = 'null'::jsonb, 'second yes/no blocked';
end $$;

-- Translations: service role only, and gone with the original.
insert into public.content_translations (kind, item_id, lang, source_lang, source_hash, texts) values
  ('debate', 'c0000000-0000-0000-0000-0000000004a1', 'fr', 'en', 'x', '{"prompt":"Il pleut ?"}');
set role authenticated;
do $$ begin
  begin
    perform 1 from public.content_translations;
    assert false, 'translations readable by users';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
delete from public.comparisons where id = 'c0000000-0000-0000-0000-0000000004a1';
do $$ begin
  assert (select count(*) from public.content_translations) = 0, 'translation outlived the debate';
end $$;
\echo translations_test: ok
