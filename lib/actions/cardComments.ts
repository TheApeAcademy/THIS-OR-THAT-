"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/dbError";

// Returns { error } rather than throwing so the message survives production.
export async function postCardCommentAction(
  cardId: string,
  shareSlug: string,
  body: string,
  parentCommentId?: string
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to comment." };

  const trimmed = body.trim().slice(0, 500);
  if (!trimmed) return { error: "Comment can't be empty." };
  // Moderated after posting (DB trigger → moderate-text), so nobody waits.

  const { error } = await supabase.from("card_comments").insert({
    card_id: cardId,
    user_id: user.id,
    body: trimmed,
    parent_comment_id: parentCommentId ?? null,
  });
  if (error) return { error: friendlyDbError(error, "Slow down a little - or you can't comment on this card.") };

  revalidatePath(`/card/${shareSlug}`);
  return {};
}
