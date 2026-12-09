export interface CommentAuthor {
  username: string;
  avatarUrl: string | null;
}

export interface ReactionCounts {
  helpful: number;
  funny: number;
  convincing: number;
}

export interface CommentNode {
  id: string;
  body: string;
  optionId: string;
  likeCount: number;
  likedByMe: boolean;
  reactionCounts: ReactionCounts;
  myReactions: Set<string>;
  createdAt: string;
  editedAt: string | null;
  /** null for a masked comment: the author is shown only as `mask`. */
  author: (CommentAuthor & { id: string }) | null;
  /** Per-debate mask ("Velvet Falcon #3fa") when the comment is masked. */
  mask: string | null;
  isMine: boolean;
  replies: CommentNode[];
}

/** A row from the get_comments() RPC (comments.user_id is never exposed). */
export interface FlatComment {
  id: string;
  comparison_id: string;
  body: string;
  option_id: string;
  parent_comment_id: string | null;
  like_count: number;
  helpful_count: number;
  funny_count: number;
  convincing_count: number;
  created_at: string;
  edited_at: string | null;
  is_anonymous: boolean;
  anon_handle: string | null;
  author_id: string | null;
  author_username: string | null;
  author_avatar_url: string | null;
  is_mine: boolean;
}

/** Display name for a comment author: their username, or their mask. */
export function commentAuthorLabel(c: Pick<FlatComment, "is_anonymous" | "anon_handle" | "author_username">) {
  return c.is_anonymous ? c.anon_handle ?? "Masked" : c.author_username ?? "unknown";
}

export function buildCommentTree(
  flat: FlatComment[],
  likedIds: Set<string>,
  myReactionsByComment: Map<string, Set<string>> = new Map()
): Record<string, CommentNode[]> {
  const nodes = new Map<string, CommentNode>();

  for (const c of flat) {
    nodes.set(c.id, {
      id: c.id,
      body: c.body,
      optionId: c.option_id,
      likeCount: c.like_count,
      likedByMe: likedIds.has(c.id),
      reactionCounts: { helpful: c.helpful_count, funny: c.funny_count, convincing: c.convincing_count },
      myReactions: myReactionsByComment.get(c.id) ?? new Set(),
      createdAt: c.created_at,
      editedAt: c.edited_at,
      author:
        c.is_anonymous || !c.author_id
          ? null
          : { id: c.author_id, username: c.author_username ?? "unknown", avatarUrl: c.author_avatar_url },
      mask: c.is_anonymous ? c.anon_handle ?? "Masked" : null,
      isMine: c.is_mine,
      replies: [],
    });
  }

  const topLevelByOption: Record<string, CommentNode[]> = {};

  for (const c of flat) {
    const node = nodes.get(c.id)!;
    if (c.parent_comment_id) {
      nodes.get(c.parent_comment_id)?.replies.push(node);
    } else {
      (topLevelByOption[c.option_id] ??= []).push(node);
    }
  }

  return topLevelByOption;
}

// Card comments have no option_id (no vote sides) or like_count (no
// per-comment likes), so they get their own small, independent tree shape
// rather than being forced into CommentNode/FlatComment above.
export interface CardCommentNode {
  id: string;
  body: string;
  createdAt: string;
  author: CommentAuthor;
  replies: CardCommentNode[];
}

export interface FlatCardComment {
  id: string;
  body: string;
  parent_comment_id: string | null;
  created_at: string;
  profiles: { username: string; avatar_url: string | null; profile_photo_url: string | null } | null;
}

export function buildCardCommentTree(flat: FlatCardComment[]): CardCommentNode[] {
  const nodes = new Map<string, CardCommentNode>();

  for (const c of flat) {
    nodes.set(c.id, {
      id: c.id,
      body: c.body,
      createdAt: c.created_at,
      author: {
        username: c.profiles?.username ?? "unknown",
        avatarUrl: c.profiles?.profile_photo_url ?? c.profiles?.avatar_url ?? null,
      },
      replies: [],
    });
  }

  const topLevel: CardCommentNode[] = [];
  for (const c of flat) {
    const node = nodes.get(c.id)!;
    if (c.parent_comment_id) {
      nodes.get(c.parent_comment_id)?.replies.push(node);
    } else {
      topLevel.push(node);
    }
  }
  return topLevel;
}
