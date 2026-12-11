import { toPollLayout } from "@/lib/pollLayout";
import { toPostType, toTypeMeta, toPredictionState } from "@/lib/debateType";
import type { ComparisonCardData } from "@/components/ComparisonCard";

interface RawOption {
  id: string;
  side: string;
  label: string;
  image_url: string | null;
  /** Credit line for a stock/Wikimedia photo the matcher picked. */
  image_credit?: string | null;
  media_url?: string | null;
  media_removed_at?: string | null;
  media_type?: string | null;
  vote_count: number;
  statement?: string | null;
  claimed_by?: string | null;
  claimant?: { username: string; avatar_url: string | null; profile_photo_url: string | null } | null;
}

export interface RawComparisonWithOptions {
  id: string;
  prompt: string | null;
  view_count?: number;
  expires_at?: string | null;
  is_sponsored?: boolean;
  sponsor_label?: string | null;
  comparison_hashtags?: { hashtags: { tag: string } | null }[];
  poll_layout?: string | null;
  post_type?: string | null;
  type_meta?: unknown;
  settled_at?: string | null;
  result_void?: boolean | null;
  correct_side?: string | null;
  match?: { league: string | null; status: string; home_score: number | null; away_score: number | null; kickoff_at: string } | null;
  category?: { label: string } | null;
  comparison_options: RawOption[];
}

export function toMediaType(t: string | null | undefined): "video" | "audio" | null {
  return t === "video" || t === "audio" ? t : null;
}

export function toComparisonCardData(
  raw: RawComparisonWithOptions,
  votedOptionId?: string | null
): ComparisonCardData | null {
  const options = [...raw.comparison_options].sort((a, b) => a.side.localeCompare(b.side));
  if (options.length < 2) return null;

  return {
    id: raw.id,
    prompt: raw.prompt,
    viewCount: raw.view_count ?? 0,
    expiresAt: raw.expires_at ?? null,
    isSponsored: raw.is_sponsored ?? false,
    sponsorLabel: raw.sponsor_label ?? null,
    hashtags: (raw.comparison_hashtags ?? [])
      .map((ch) => ch.hashtags?.tag)
      .filter((tag): tag is string => !!tag),
    options: options.map((o) => ({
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
    })),
    votedOptionId: votedOptionId ?? null,
    pollLayout: toPollLayout(raw.poll_layout),
    category: raw.category?.label ?? null,
    postType: toPostType(raw.post_type),
    typeMeta: toTypeMeta(raw.type_meta),
    prediction: toPredictionState(toPostType(raw.post_type), raw, raw.comparison_options),
  };
}
