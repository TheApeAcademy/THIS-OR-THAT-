-- Signed-out visitors read polls through the "active comparisons are publicly
-- readable" policy, which calls owns_comparison(). 0097 revoked it from anon;
-- the grant was put back by hand in production and never recorded, so a
-- database built from this repo refused every public poll. It only ever
-- answers for auth.uid(), so for a visitor it is always false.
grant execute on function public.owns_comparison(uuid) to anon;
