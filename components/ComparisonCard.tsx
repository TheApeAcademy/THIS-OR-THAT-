"use client";

import { useEffect, type ReactNode } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import type { VerdictState } from "@/components/VerdictBadge";
import { VerdictBanner } from "@/components/VerdictBanner";
import { PollOptions } from "@/components/poll/PollOptions";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import { buzz } from "@/lib/haptics";
import { computeVerdict } from "@/lib/verdict";
import { formatTimeLeft, isExpired } from "@/lib/countdown";
import { incrementComparisonViewAction } from "@/lib/actions/viewComparison";
import type { PollLayout } from "@/lib/pollLayout";
import type { PostType, PredictionState, TypeMeta } from "@/lib/debateType";
import type { FeedOptionData } from "@/lib/feedComparisons";

export interface ComparisonOptionData {
  id: string;
  label: string;
  imageUrl?: string | null;
  mediaUrl?: string | null;
  mediaType?: "video" | "audio" | null;
  voteCount: number;
  /** Set on Duel Mode options - the debater's own point, shown on their tile. */
  statement?: string | null;
  claimant?: { username: string; avatarUrl: string | null } | null;
}

export interface ComparisonCardData {
  id: string;
  prompt?: string | null;
  viewCount?: number;
  expiresAt?: string | null;
  options: ComparisonOptionData[];
  votedOptionId?: string | null;
  hashtags?: string[];
  isSponsored?: boolean;
  sponsorLabel?: string | null;
  pollLayout?: PollLayout;
  category?: string | null;
  postType?: PostType;
  typeMeta?: TypeMeta;
  prediction?: PredictionState;
}

interface ComparisonCardProps {
  comparison: ComparisonCardData;
  onVote: (optionId: string) => void;
  /** "detail" drops the card chrome and meta line (the page's top bar shows them) and shows compact results once voted. */
  variant?: "card" | "detail";
  /** Sits right under the question. */
  afterTitle?: ReactNode;
}

export function ComparisonCard({ comparison, onVote, variant = "card", afterTitle }: ComparisonCardProps) {
  const { id, prompt, options, votedOptionId, expiresAt, hashtags, isSponsored, sponsorLabel } = comparison;
  const hasVoted = !!votedOptionId;
  const total = options.reduce((sum, o) => sum + o.voteCount, 0);
  const timeLeft = expiresAt ? formatTimeLeft(expiresAt) : null;
  const expired = isExpired(expiresAt ?? null);
  const verdict = computeVerdict(options);
  const verdictFor = (o: FeedOptionData): VerdictState =>
    verdict.winnerIds.includes(o.id) ? (verdict.isTie ? "tied" : "winning") : undefined;
  const pctFor = (o: FeedOptionData) => (total > 0 ? Math.round((o.voteCount / total) * 100) : 0);
  const heading = prompt || options.map((o) => o.label).join(" or ") + "?";
  const isDetail = variant === "detail";
  const pollOptions: FeedOptionData[] = options.map((o) => ({ ...o, imageUrl: o.imageUrl ?? null }));

  useEffect(() => {
    const key = `viewed:${id}`;
    if (typeof window === "undefined" || sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    incrementComparisonViewAction(id).catch(() => {});
  }, [id]);

  // After voting, the detail page shrinks the poll to a results strip so
  // the discussion gets the room (Detail.dc.html 1a).
  const compactResults = isDetail && hasVoted;
  const layout: PollLayout = compactResults ? (options.length === 2 ? "auto" : "bars") : (comparison.pollLayout ?? "auto");
  const height = compactResults
    ? options.length === 2
      ? "150px"
      : undefined
    : isDetail
      ? undefined
      : "clamp(240px, 42dvh, 380px)";

  return (
    <div className={clsx(!isDetail && "overflow-hidden rounded-[28px] bg-surface px-3 pb-4 pt-4")}>
      {!isDetail && (
        <p className="label-mono px-2 text-text-muted">
          {[comparison.category ? `#${comparison.category}` : null, total > 0 && (hasVoted || expired) ? `${total.toLocaleString("en")} ${total === 1 ? "vote" : "votes"}` : null]
            .filter(Boolean)
            .join(" · ") || "New poll"}
        </p>
      )}
      {(isSponsored || timeLeft || (expiresAt && expired)) && (
        <div className={clsx("flex flex-wrap gap-1.5", !isDetail && "px-2", "mt-3")}>
          {isSponsored && <span className="tag-pill">Sponsored{sponsorLabel ? ` · ${sponsorLabel}` : ""}</span>}
          {timeLeft && !expired && <span className="tag-pill !border-danger/40 !text-danger">Ends {timeLeft.replace(/ left$/, "")}</span>}
        </div>
      )}
      {expiresAt && expired && comparison.postType !== "prediction" && (
        <div className={clsx("mt-3", !isDetail && "px-2")}>
          <VerdictBanner comparisonId={id} options={options} />
        </div>
      )}
      {isDetail ? (
        <PollTitle text={heading} size={pollTitleSize(heading, 30)} className="mb-4 mt-2 px-1" />
      ) : (
        <Link href={`/comparison/${id}`}>
          <PollTitle text={heading} size={pollTitleSize(heading, 26)} className="mb-4 mt-2.5 px-2" />
        </Link>
      )}
      {afterTitle}
      <PollOptions
        options={pollOptions}
        layout={layout}
        hasVoted={hasVoted}
        votedOptionId={votedOptionId ?? null}
        pctFor={pctFor}
        verdictFor={verdictFor}
        onVote={(optionId) => {
          if (optionId === votedOptionId) return;
          buzz(18);
          onVote(optionId);
        }}
        height={height}
        postType={comparison.postType}
        typeMeta={comparison.typeMeta}
        comparisonId={id}
      />
      {hashtags && hashtags.length > 0 && (
        <div className={clsx("mt-3 flex flex-wrap gap-x-2.5 font-mono text-xs font-medium uppercase tracking-[0.06em] text-text-muted", !isDetail && "px-2")}>
          {hashtags.map((tag) => (
            <Link key={tag} href={`/hashtag/${tag}`} className="hover:text-accent">
              #{tag}
            </Link>
          ))}
        </div>
      )}
      {!isDetail && hasVoted && (
        <Link href={`/comparison/${id}`} className="mt-3 block px-2 text-sm font-semibold text-accent">
          Discussion →
        </Link>
      )}
    </div>
  );
}
