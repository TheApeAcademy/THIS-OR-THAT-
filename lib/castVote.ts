"use client";

import { track } from "@/lib/analytics";

import { voteAction } from "@/lib/actions/vote";

// Client-side wrapper: the server action returns { error } (so the message
// survives production), this turns it back into a rejection for callers
// that roll back optimistic UI in a catch.
export async function castVote(comparisonId: string, optionId: string): Promise<void> {
  const result = await voteAction(comparisonId, optionId);
  if (result?.error) throw new Error(result.error);
  track("vote");
}
