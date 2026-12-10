"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { friendlyDbError } from "@/lib/dbError";

const MAX_COMMENT_LENGTH = 2000;

export async function postCommentAction(
  comparisonId: string,
  optionId: string,
  body: string,
  parentCommentId?: string,
  isAnonymous = false
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to comment." };

  const trimmed = body.trim().slice(0, MAX_COMMENT_LENGTH);
  if (!trimmed) return { error: "Comment can't be empty." };
  // Moderated after posting (DB trigger → moderate-text), so nobody waits.

  const { error } = await supabase.from("comments").insert({
    comparison_id: comparisonId,
    option_id: optionId,
    user_id: user.id,
    body: trimmed,
    parent_comment_id: parentCommentId ?? null,
    // Masked: shown under a per-debate mask instead of the profile. Anonymous
    // mode forces this on in the database whatever is sent here.
    is_anonymous: isAnonymous,
  });
  if (error) {
    return {
      error: friendlyDbError(error, "Slow down a little - or you can't comment on this debate right now."),
    };
  }

  revalidatePath(`/comparison/${comparisonId}`);
  return {};
}


export async function editCommentAction(commentId: string, body: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to edit." };

  const trimmed = body.trim().slice(0, MAX_COMMENT_LENGTH);
  if (!trimmed) return { error: "Comment can't be empty." };

  const { data: comment, error } = await supabase
    .from("comments")
    .update({ body: trimmed, edited_at: new Date().toISOString() })
    .eq("id", commentId)
    .select("comparison_id")
    .single();
  if (error) return { error: friendlyDbError(error, "Couldn't save that edit.") };

  revalidatePath(`/comparison/${comment.comparison_id}`);
  return {};
}

export async function deleteCommentAction(commentId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: comment, error } = await supabase
    .from("comments")
    .update({ status: "removed" })
    .eq("id", commentId)
    .select("comparison_id")
    .single();
  if (error) throw error;

  revalidatePath(`/comparison/${comment.comparison_id}`);
}

// Deletion is a soft status flip (see above), so undo is just flipping it
// back within the short window the UI shows an "Undo" affordance for.
export async function restoreCommentAction(commentId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { data: comment, error } = await supabase
    .from("comments")
    .update({ status: "active" })
    .eq("id", commentId)
    .select("comparison_id")
    .single();
  if (error) throw error;

  revalidatePath(`/comparison/${comment.comparison_id}`);
}

export type CommentReactionType = "helpful" | "funny" | "convincing";

export async function toggleCommentReactionAction(
  commentId: string,
  type: CommentReactionType,
  add: boolean
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  if (add) {
    const { error } = await supabase
      .from("comment_reactions")
      .insert({ comment_id: commentId, user_id: user.id, type });
    if (error && error.code !== "23505") throw error;
  } else {
    const { error } = await supabase
      .from("comment_reactions")
      .delete()
      .eq("comment_id", commentId)
      .eq("user_id", user.id)
      .eq("type", type);
    if (error) throw error;
  }
}

export async function toggleCommentLikeAction(commentId: string, like: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  if (like) {
    const { error } = await supabase
      .from("comment_likes")
      .insert({ comment_id: commentId, user_id: user.id });
    if (error && error.code !== "23505") throw error;
  } else {
    const { error } = await supabase
      .from("comment_likes")
      .delete()
      .eq("comment_id", commentId)
      .eq("user_id", user.id);
    if (error) throw error;
  }
}
