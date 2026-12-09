// Turns a Postgres/PostgREST error into something a person can read.
// Messages raised on purpose by our triggers/RPCs (P0001) are already
// written for users; RLS refusals are not, so they get the caller's hint.
export function friendlyDbError(
  error: { code?: string; message?: string } | null | undefined,
  rlsHint = "You can't do that right now."
): string {
  if (!error) return "Something went wrong - try again.";
  if (error.code === "42501" || error.message?.includes("row-level security")) return rlsHint;
  if (error.code === "P0001" && error.message) return error.message;
  if (error.code === "23505") return "Already done.";
  return "Something went wrong - try again.";
}
