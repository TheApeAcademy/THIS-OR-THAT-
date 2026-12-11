create policy "votes only on live comparisons" on public.votes as restrictive for insert to authenticated
with check (exists (select 1 from public.comparisons c where c.id = votes.comparison_id and c.status = 'active'));
