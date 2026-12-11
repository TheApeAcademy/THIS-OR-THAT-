import { toMediaType } from "@/lib/comparisons";
export interface FeedOptionData {
  id: string;
  label: string;
  imageUrl: string | null;
  mediaUrl?: string | null;
  /** Clip taken down for copyright (0126). */
  mediaRemoved?: boolean;
  mediaType?: "video" | "audio" | null;
  voteCount: number;
  /** Set on Duel Mode options - the debater's own point, shown on their tile. */
  statement?: string | null;
  claimant?: { username: string; avatarUrl: string | null } | null;
}

export interface FeedCommentPreview {
  id: string;
  body: string;
  likeCount: number;
  /** username is the author's mask when `masked` is true. */
  author: { username: string; avatarUrl: string | null; masked?: boolean };
}

export interface FeedCreator {
  id: string;
  username: string;
  avatarUrl: string | null;
  isSeedAccount: boolean;
}

export interface FeedComparisonData {
  id: string;
  prompt: string | null;
  caption: string | null;
  funFact: string | null;
  options: FeedOptionData[];
  votedOptionId: string | null;
  /** The viewer's vote is private - never surfaced on a share card. */
  votePrivate?: boolean;
  likeCount: number;
  likedByMe: boolean;
  savedByMe: boolean;
  commentCount: number;
  viewCount: number;
  expiresAt: string | null;
  topComments: FeedCommentPreview[];
  creator: FeedCreator | null;
  /** Posted anonymously - no creator is ever exposed. */
  isAnonymous?: boolean;
  /** The viewer posted this (also true for their own anonymous posts). */
  isMine?: boolean;
  followedByMe: boolean;
  repostCount: number;
  repostedByMe: boolean;
  /** Set when this card is here because someone the viewer follows reposted it. */
  repostedBy: string | null;
  hashtags: string[];
  isSponsored: boolean;
  /** Verified topic: stayed hot for weeks (see 0107). */
  verified: boolean;
  /** One of the hottest debates right now. */
  trending: boolean;
  /** Set when this debate is an angle on a bigger topic ("career goals only"). */
  angle: string | null;
  sponsorLabel: string | null;
  createdAt: string;
  isPinned: boolean;
  commentsLocked: boolean;
  /** Creator's layout choice (Poll Layouts.dc.html); "auto" picks by option count. */
  pollLayout: PollLayout;
  /** Category label for the mono pill on the card ("TRAVEL"). */
  category: string | null;
  /** Debate type and its settings (lib/debateType.ts). */
  postType?: PostType;
  typeMeta?: TypeMeta;
  prediction?: PredictionState;
}

import { toPollLayout, type PollLayout } from "@/lib/pollLayout";
import { toPostType, toTypeMeta, toPredictionState, type PostType, type PredictionState, type TypeMeta } from "@/lib/debateType";
export { toPollLayout, type PollLayout };

export interface RawFeedComparison {
  id: string;
  prompt: string | null;
  caption: string | null;
  fun_fact: string | null;
  like_count: number;
  comment_count: number;
  view_count: number;
  expires_at: string | null;
  created_at: string;
  pinned_at?: string | null;
  comments_locked?: boolean;
  repost_count: number;
  is_sponsored?: boolean;
  sponsor_label?: string | null;
  comparison_hashtags?: { hashtags: { tag: string } | null }[];
  is_anonymous?: boolean;
  verified_at?: string | null;
  trending_since?: string | null;
  angle?: string | null;
  poll_layout?: string | null;
  post_type?: string | null;
  type_meta?: unknown;
  settled_at?: string | null;
  result_void?: boolean | null;
  correct_side?: string | null;
  match?: { league: string | null; status: string; home_score: number | null; away_score: number | null; kickoff_at: string } | null;
  category?: { label: string } | null;
  creator: {
    id: string;
    username: string;
    avatar_url: string | null;
    profile_photo_url: string | null;
    is_seed_account: boolean;
  } | null;
  comparison_options: {
    id: string;
    side: string;
    label: string;
    image_url: string | null;
    media_url?: string | null;
    media_removed_at?: string | null;
    media_type?: string | null;
    vote_count: number;
    statement?: string | null;
    claimant?: { username: string; avatar_url: string | null; profile_photo_url: string | null } | null;
  }[];
}

export function toFeedComparisonData(
  raw: RawFeedComparison,
  votedOptionId: string | null,
  likedByMe: boolean,
  savedByMe: boolean,
  topComments: FeedCommentPreview[] = [],
  followedByMe: boolean = false,
  repostedByMe: boolean = false,
  repostedBy: string | null = null
): FeedComparisonData | null {
  const options = [...raw.comparison_options]
    .sort((a, b) => a.side.localeCompare(b.side))
    .map((o) => ({
      id: o.id,
      label: o.label,
      imageUrl: o.image_url,
      mediaUrl: o.media_url ?? null,
      mediaRemoved: !!o.media_removed_at,
      mediaType: toMediaType(o.media_type),
      voteCount: o.vote_count,
      statement: o.statement ?? null,
      claimant: o.claimant
        ? { username: o.claimant.username, avatarUrl: o.claimant.profile_photo_url ?? o.claimant.avatar_url }
        : null,
    }));
  if (options.length < 2 || options.length > (raw.post_type === "tier_list" ? 20 : 8)) return null;

  return {
    id: raw.id,
    prompt: raw.prompt,
    caption: raw.caption,
    funFact: raw.fun_fact,
    options,
    votedOptionId,
    likeCount: raw.like_count,
    likedByMe,
    savedByMe,
    commentCount: raw.comment_count,
    viewCount: raw.view_count,
    expiresAt: raw.expires_at,
    topComments,
    creator: raw.creator
      ? {
          id: raw.creator.id,
          username: raw.creator.username,
          avatarUrl: raw.creator.profile_photo_url ?? raw.creator.avatar_url,
          isSeedAccount: raw.creator.is_seed_account,
        }
      : null,
    isAnonymous: !!raw.is_anonymous,
    followedByMe,
    repostCount: raw.repost_count,
    repostedByMe,
    repostedBy,
    hashtags: (raw.comparison_hashtags ?? []).map((ch) => ch.hashtags?.tag).filter((tag): tag is string => !!tag),
    isSponsored: raw.is_sponsored ?? false,
    verified: !!raw.verified_at,
    trending: !!raw.trending_since,
    angle: raw.angle ?? null,
    sponsorLabel: raw.sponsor_label ?? null,
    createdAt: raw.created_at,
    isPinned: !!raw.pinned_at,
    commentsLocked: raw.comments_locked ?? false,
    pollLayout: toPollLayout(raw.poll_layout),
    category: raw.category?.label ?? null,
    postType: toPostType(raw.post_type),
    typeMeta: toTypeMeta(raw.type_meta),
    prediction: toPredictionState(toPostType(raw.post_type), raw, raw.comparison_options),
  };
}
