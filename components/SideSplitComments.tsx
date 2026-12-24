"use client";

import { track } from "@/lib/analytics";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { MentionText } from "@/components/MentionText";
import { TranslateButton } from "@/components/TranslateButton";
import { useTranslation } from "@/lib/useTranslation";
import { HeartIcon } from "@/components/ui/icons";
import { ReportButton } from "@/components/ReportButton";
import {
  postCommentAction,
  toggleCommentLikeAction,
  toggleCommentReactionAction,
  editCommentAction,
  deleteCommentAction,
  restoreCommentAction,
  type CommentReactionType,
} from "@/lib/actions/comments";
import { toggleBlockAction, toggleMuteAction } from "@/lib/actions/blocks";
import { formatRelativeTime } from "@/lib/relativeTime";
import { buzz } from "@/lib/haptics";
import { createClient } from "@/lib/supabase/client";
import type { CommentNode } from "@/lib/commentTree";

export interface SideData {
  optionId: string;
  label: string;
  comments: CommentNode[];
}

interface SideSplitCommentsProps {
  comparisonId: string;
  sides: SideData[];
  votedOptionId: string;
  viewerId: string;
  /** Account-wide anonymous mode: every comment is masked, no toggle. */
  anonymousMode: boolean;
  /** Comment count when the page rendered, for the "new comments" banner. */
  initialCommentCount: number;
}

type SortMode = "top" | "newest" | "debated" | "convincing";

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: "top", label: "Top" },
  { value: "newest", label: "Newest" },
  { value: "debated", label: "Most debated" },
  { value: "convincing", label: "Most convincing" },
];

const REACTIONS: { type: CommentReactionType; emoji: string; label: string }[] = [
  { type: "helpful", emoji: "💡", label: "Helpful" },
  { type: "funny", emoji: "😂", label: "Funny" },
  { type: "convincing", emoji: "🎯", label: "Convincing" },
];

function countReplies(node: CommentNode): number {
  return node.replies.reduce((sum, r) => sum + 1 + countReplies(r), 0);
}

function sortComments(comments: CommentNode[], mode: SortMode): CommentNode[] {
  const copy = [...comments];
  if (mode === "newest") return copy.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  if (mode === "debated") return copy.sort((a, b) => countReplies(b) - countReplies(a));
  if (mode === "convincing") return copy.sort((a, b) => b.reactionCounts.convincing - a.reactionCounts.convincing);
  return copy.sort((a, b) => b.likeCount - a.likeCount);
}

export function SideSplitComments({
  comparisonId,
  sides,
  votedOptionId,
  anonymousMode,
  initialCommentCount,
}: SideSplitCommentsProps) {
  const router = useRouter();
  const votedIndex = sides.findIndex((s) => s.optionId === votedOptionId);
  const [activeIndex, setActiveIndex] = useState(votedIndex >= 0 ? votedIndex : 0);
  const [sortMode, setSortMode] = useState<SortMode>("top");
  const active = sides[activeIndex];
  const canComment = active.optionId === votedOptionId;

  const sortedComments = useMemo(() => sortComments(active.comments, sortMode), [active.comments, sortMode]);
  const labelByOption = useMemo(() => new Map(sides.map((s) => [s.optionId, s.label])), [sides]);

  // Comments themselves aren't broadcast (a Realtime row would carry the
  // author's user_id, unmasking masked comments), so this watches the
  // debate's comment_count instead. Our own posts are subtracted so they
  // never show up as "new"; fresh server data resets the baseline.
  const [liveCount, setLiveCount] = useState<number | null>(null);
  const [ownPosts, setOwnPosts] = useState(0);
  const [baseCount, setBaseCount] = useState(initialCommentCount);
  if (baseCount !== initialCommentCount) {
    setBaseCount(initialCommentCount);
    setOwnPosts(0);
    setLiveCount(null);
  }
  const newCommentCount = liveCount === null ? 0 : Math.max(0, liveCount - baseCount - ownPosts);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`comments-${comparisonId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "comparisons", filter: `id=eq.${comparisonId}` },
        (payload) => {
          const count = (payload.new as { comment_count?: number }).comment_count;
          if (typeof count === "number") setLiveCount(count);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [comparisonId]);

  const onOwnPost = () => setOwnPosts((n) => n + 1);

  return (
    <div className="flex flex-col gap-4">
      {newCommentCount > 0 && (
        <button
          onClick={() => {
            setLiveCount(null);
            router.refresh();
          }}
          className="tap-scale rounded-full bg-accent-soft py-2 text-center text-sm font-semibold text-accent"
        >
          {newCommentCount} new {newCommentCount === 1 ? "comment" : "comments"} — tap to see
        </button>
      )}
      <div className="flex gap-1 rounded-full bg-surface-raised p-1">
        {sides.map((side, i) => (
          <button
            key={side.optionId}
            onClick={() => setActiveIndex(i)}
            className={clsx(
              "tap-scale min-w-0 flex-1 truncate rounded-full px-3 py-2 text-sm font-medium transition-colors",
              i === activeIndex ? "bg-accent-fill text-white" : "text-text-secondary"
            )}
          >
            {side.label} · {side.comments.length}
          </button>
        ))}
      </div>

      {canComment && (
        <Composer
          comparisonId={comparisonId}
          optionId={active.optionId}
          label={active.label}
          anonymousMode={anonymousMode}
          onPosted={onOwnPost}
        />
      )}

      {active.comments.length > 1 && (
        <div className="flex flex-wrap justify-end gap-1">
          {SORT_OPTIONS.map((o) => (
            <button
              key={o.value}
              onClick={() => setSortMode(o.value)}
              className={clsx(
                "tap-scale label-mono rounded-full px-2.5 py-1.5",
                sortMode === o.value ? "bg-surface-2 text-text-primary" : "text-text-muted"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-4">
        {active.comments.length === 0 && (
          <div className="py-8 text-center">
            {canComment ? (
              <>
                <p className="text-sm font-semibold text-text-primary">Be the first to defend {active.label}</p>
                <p className="mt-1 text-xs text-text-secondary">
                  {sides.every((s) => s.comments.length === 0)
                    ? "Opening a debate earns you +3 rep and the First Take badge."
                    : "The other side is talking. Don't let them win by default."}
                </p>
              </>
            ) : (
              <p className="text-sm text-text-secondary">Nobody&apos;s defended {active.label} yet.</p>
            )}
          </div>
        )}
        {sortedComments.map((comment) => (
          <CommentItem
            key={comment.id}
            comment={comment}
            comparisonId={comparisonId}
            optionId={active.optionId}
            canReply={canComment}
            labelByOption={labelByOption}
            anonymousMode={anonymousMode}
            onOwnPost={onOwnPost}
          />
        ))}
      </div>
    </div>
  );
}

function Composer({
  comparisonId,
  optionId,
  label,
  parentCommentId,
  anonymousMode,
  onPosted,
}: {
  comparisonId: string;
  optionId: string;
  label: string;
  parentCommentId?: string;
  anonymousMode: boolean;
  onPosted?: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [masked, setMasked] = useState(anonymousMode);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const submit = () => {
    if (!draft.trim()) return;
    setError(null);
    const body = draft.trim();
    startTransition(async () => {
      try {
        const res = await postCommentAction(comparisonId, optionId, body, parentCommentId, anonymousMode || masked);
        if (res?.error) {
          setError(res.error);
          return;
        }
        setDraft("");
        track("comment_posted", { from: "debate" });
        onPosted?.();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't post that - try again.");
      }
    });
  };

  const isMasked = anonymousMode || masked;

  return (
    <div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => !anonymousMode && setMasked((m) => !m)}
          disabled={anonymousMode}
          aria-pressed={isMasked}
          aria-label={isMasked ? "Posting masked" : "Posting as you"}
          title={
            anonymousMode
              ? "Anonymous mode is on: every comment is masked"
              : isMasked
                ? "Masked: shown as a random mask, not your profile"
                : "Tap to post masked"
          }
          className={clsx(
            "tap-scale flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-base transition-colors",
            isMasked ? "border-text-primary bg-text-primary text-surface" : "border-border text-text-secondary"
          )}
        >
          🎭
        </button>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder={
            isMasked
              ? parentCommentId
                ? `Reply to @${label} masked…`
                : `Defend “${label}” (masked)…`
              : parentCommentId
                ? `Reply to @${label}…`
                : `Defend “${label}”…`
          }
          className="h-11 min-w-0 flex-1 rounded-full bg-surface-raised px-4 text-sm text-text-primary outline-none placeholder:text-text-muted focus:ring-2 focus:ring-accent/50"
        />
        <button
          type="button"
          onClick={submit}
          disabled={isPending || !draft.trim()}
          aria-label="Post"
          className="tap-scale flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-fill text-white disabled:opacity-40"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M4 12 20 4l-6 16-2.5-7L4 12Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {isMasked && !parentCommentId && (
        <p className="mt-1.5 text-xs text-text-secondary">
          Masked: people see a random mask for this debate, never your profile.
        </p>
      )}
      {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}

function CommentItem({
  comment,
  comparisonId,
  optionId,
  canReply,
  labelByOption,
  anonymousMode,
  onOwnPost,
  isReply = false,
}: {
  isReply?: boolean;
  comment: CommentNode;
  comparisonId: string;
  optionId: string;
  canReply: boolean;
  labelByOption: Map<string, string>;
  anonymousMode: boolean;
  onOwnPost: () => void;
}) {
  const router = useRouter();
  const [liked, setLiked] = useState(comment.likedByMe);
  const [count, setCount] = useState(comment.likeCount);
  const [reactions, setReactions] = useState(comment.reactionCounts);
  const [myReactions, setMyReactions] = useState(comment.myReactions);
  const [replying, setReplying] = useState(false);
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState(comment.body);
  const [editedAt, setEditedAt] = useState(comment.editedAt);
  const [draft, setDraft] = useState(comment.body);
  const [hidden, setHidden] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [, startTransition] = useTransition();

  const translation = useTranslation("comment", comment.id, body);

  const isMine = comment.isMine;
  const author = comment.author;
  const displayName = author?.username ?? comment.mask ?? "Masked";

  const toggleLike = () => {
    const next = !liked;
    setLiked(next);
    setCount((c) => c + (next ? 1 : -1));
    buzz(next ? 14 : 8);
    startTransition(async () => {
      await toggleCommentLikeAction(comment.id, next);
    });
  };

  const toggleReaction = (type: CommentReactionType) => {
    const active = myReactions.has(type);
    const next = new Set(myReactions);
    if (active) next.delete(type);
    else next.add(type);
    setMyReactions(next);
    setReactions((prev) => ({ ...prev, [type]: prev[type] + (active ? -1 : 1) }));
    startTransition(async () => {
      await toggleCommentReactionAction(comment.id, type, !active).catch(() => {
        setMyReactions(myReactions);
        setReactions((prev) => ({ ...prev, [type]: prev[type] + (active ? 1 : -1) }));
      });
    });
  };

  const saveEdit = () => {
    if (!draft.trim() || draft.trim() === body) {
      setEditing(false);
      setDraft(body);
      return;
    }
    const next = draft.trim();
    setBody(next);
    setEditedAt(new Date().toISOString());
    setEditing(false);
    startTransition(async () => {
      const res = await editCommentAction(comment.id, next).catch(() => ({ error: "Couldn't save that edit." }));
      if (res?.error) {
        setBody(comment.body);
        setEditedAt(comment.editedAt);
        alert(res.error);
      }
    });
  };

  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const remove = () => {
    setPendingDelete(true);
    startTransition(() => {
      deleteCommentAction(comment.id).catch(() => setPendingDelete(false));
    });
    undoTimer.current = setTimeout(() => {
      setPendingDelete(false);
      setHidden(true);
    }, 5000);
  };

  const undoRemove = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setPendingDelete(false);
    startTransition(() => {
      restoreCommentAction(comment.id).catch(() => setHidden(true));
    });
  };

  // Masked authors can't be muted or blocked by id: the id is exactly what
  // the mask hides, and a block list would then name them. They can be
  // hidden here and reported; moderators see through masks.
  const mute = () => {
    setHidden(true);
    if (!author) return;
    startTransition(async () => {
      await toggleMuteAction(author.id, true).catch(() => {});
      router.refresh();
    });
  };

  const block = () => {
    setHidden(true);
    if (!author) return;
    startTransition(async () => {
      await toggleBlockAction(author.id, true).catch(() => {});
      router.refresh();
    });
  };

  if (hidden) return null;

  if (pendingDelete) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg bg-surface px-3 py-2.5 text-sm">
        <span className="text-text-secondary">Comment deleted</span>
        <button onClick={undoRemove} className="tap-scale font-semibold text-accent">
          Undo
        </button>
      </div>
    );
  }

  const votedLabel = labelByOption.get(comment.optionId);

  return (
    <div className={clsx("flex gap-3 border-b border-border/70 last:border-0", isReply ? "py-3" : "pb-4")}>
      <Avatar name={displayName} src={author?.avatarUrl} masked={!author} size={isReply ? 24 : 30} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] leading-5">
          <span className="font-semibold text-text-primary">{displayName}</span>
          {isMine && !author && <span className="text-xs text-text-muted">(you, masked)</span>}
          {votedLabel && (
            <span className="max-w-[140px] truncate rounded-full bg-accent-fill px-1.5 font-mono text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-white">
              {votedLabel}
            </span>
          )}
          <span className="text-text-muted">· {formatRelativeTime(comment.createdAt)}</span>
        </p>
        {editing ? (
          <span className="mt-1 flex items-center gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="flex-1 rounded-md border border-border bg-surface px-2 py-1 text-sm text-text-primary outline-none focus:border-accent"
              autoFocus
            />
            <button onClick={saveEdit} className="tap-scale text-xs font-semibold text-accent">
              Save
            </button>
            <button
              onClick={() => {
                setEditing(false);
                setDraft(body);
              }}
              className="tap-scale text-xs text-text-secondary"
            >
              Cancel
            </button>
          </span>
        ) : (
          <p className={clsx("mt-0.5 text-text-primary", isReply ? "text-[14px] leading-snug" : "text-[16px] leading-snug")}>
            <MentionText text={translation.texts?.body ?? body} />
          </p>
        )}
        {!editing && <TranslateButton translation={translation} className="mt-1" />}
        <div className="mt-1.5 flex flex-wrap items-center gap-3 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">
          {editedAt && <span>Edited</span>}
          <button onClick={toggleLike} className="tap-scale flex items-center gap-1">
            <HeartIcon size={14} filled={liked} /> {count}
          </button>
          {canReply && (
            <button onClick={() => setReplying((r) => !r)} className="tap-scale">
              Reply
            </button>
          )}
          {isMine ? (
            <>
              <button onClick={() => setEditing(true)} className="tap-scale">
                Edit
              </button>
              <button onClick={remove} className="tap-scale text-danger">
                Delete
              </button>
            </>
          ) : author ? (
            <>
              <button onClick={mute} className="tap-scale">
                Mute
              </button>
              <button onClick={block} className="tap-scale text-danger">
                Block
              </button>
              <ReportButton targetType="comment" targetId={comment.id} />
            </>
          ) : (
            <>
              <button onClick={() => setHidden(true)} className="tap-scale">
                Hide
              </button>
              <ReportButton targetType="comment" targetId={comment.id} />
            </>
          )}
        </div>
        <div className="mt-1 flex gap-2">
          {REACTIONS.map((r) => {
            const active = myReactions.has(r.type);
            const value = reactions[r.type];
            return (
              <button
                key={r.type}
                onClick={() => toggleReaction(r.type)}
                aria-label={r.label}
                className={clsx(
                  "tap-scale rounded-full border px-2 py-0.5 text-xs",
                  active ? "border-accent bg-accent/15 text-accent" : "border-border text-text-secondary"
                )}
              >
                {r.emoji} {value > 0 ? value : ""}
              </button>
            );
          })}
        </div>
        {replying && (
          <div className="mt-2">
            <Composer
              comparisonId={comparisonId}
              optionId={optionId}
              label={displayName}
              parentCommentId={comment.id}
              anonymousMode={anonymousMode}
              onPosted={() => {
                onOwnPost();
                setReplying(false);
              }}
            />
          </div>
        )}
        {comment.replies.length > 0 && (
          <div className="mt-2">
            {comment.replies.map((reply) => (
              <CommentItem
                key={reply.id}
                isReply
                comment={reply}
                comparisonId={comparisonId}
                optionId={optionId}
                canReply={canReply}
                labelByOption={labelByOption}
                anonymousMode={anonymousMode}
                onOwnPost={onOwnPost}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
