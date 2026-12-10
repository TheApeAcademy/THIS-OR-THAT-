"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ComparisonCard, type ComparisonCardData } from "@/components/ComparisonCard";
import { PrivatePickToggle } from "@/components/PrivatePickToggle";
import { VerifiedDebateBadge } from "@/components/VerifiedDebateBadge";
import { SideSplitComments, type SideData } from "@/components/SideSplitComments";
import { ReportButton } from "@/components/ReportButton";
import { ShareSheet } from "@/components/ShareSheet";
import { ShareIcon } from "@/components/ui/icons";
import { DebateAiOpinion } from "@/components/DebateAiOpinion";
import { SponsorToggle } from "@/components/SponsorToggle";
import { GlobalPulse, type GlobalPulseRow } from "@/components/GlobalPulse";
import { CreatorInsights, type InsightsData } from "@/components/CreatorInsights";
import { RankedChoiceVote } from "@/components/RankedChoiceVote";
import { RankedChoiceResults } from "@/components/RankedChoiceResults";
import { voteWithOfflineSupport } from "@/lib/voteWithOfflineSupport";
import { useLiveVoteCounts } from "@/lib/useLiveVoteCounts";
import { EditDebateWindow } from "@/components/EditDebateWindow";
import { recordRecentlyViewedAction } from "@/lib/actions/recentlyViewed";
import type { RankedChoiceLabeledRound } from "@/lib/actions/rankedChoice";

interface RivalryRecord {
  winsA: number;
  winsB: number;
  ties: number;
  usernameA: string;
  usernameB: string;
}

interface ComparisonDetailProps {
  comparisonId: string;
  cardData: ComparisonCardData;
  sides: SideData[] | null;
  viewerId: string;
  /** Account-wide anonymous mode: comments masked, votes private. */
  anonymousMode?: boolean;
  /** The viewer's vote is private (never on their card or in compares). */
  votePrivate?: boolean;
  commentCount?: number;
  repostCount?: number;
  repostedByMe?: boolean;
  rivalry?: RivalryRecord | null;
  isAdmin?: boolean;
  isSponsored?: boolean;
  /** Auto-verified after getting popular. */
  verified?: boolean;
  /** Trivia explanation / fun fact, revealed after voting. */
  funFact?: string | null;
  sponsorLabel?: string | null;
  initialAiOpinion?: string | null;
  globalPulse?: GlobalPulseRow[];
  insights?: InsightsData | null;
  postType?: string;
  hasRanked?: boolean;
  rankedResults?: RankedChoiceLabeledRound[];
  /** Author only: when the typo window closes (ms), null when closed. */
  editDeadline?: number | null;
}

export function ComparisonDetail({
  comparisonId,
  cardData,
  sides,
  viewerId,
  anonymousMode = false,
  votePrivate = false,
  commentCount = 0,
  repostCount = 0,
  repostedByMe = false,
  rivalry,
  isAdmin = false,
  isSponsored = false,
  verified = false,
  funFact = null,
  sponsorLabel = null,
  initialAiOpinion = null,
  globalPulse = [],
  insights = null,
  postType = "this_or_that",
  hasRanked = false,
  rankedResults = [],
  editDeadline = null,
}: ComparisonDetailProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [shareOpen, setShareOpen] = useState(false);
  const liveOptions = useLiveVoteCounts(comparisonId, cardData.options);
  const liveCardData = liveOptions === cardData.options ? cardData : { ...cardData, options: liveOptions };
  const shareHeading = cardData.prompt || cardData.options.map((o) => o.label).join(" or ") + "?";

  useEffect(() => {
    recordRecentlyViewedAction(comparisonId).catch(() => {});
  }, [comparisonId]);

  const handleVote = (optionId: string) => {
    startTransition(async () => {
      await voteWithOfflineSupport(comparisonId, optionId);
      router.refresh();
    });
  };

  const isRankedChoice = postType === "ranked_choice";

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 py-4">
      {verified && (
        <div className="flex justify-center">
          <VerifiedDebateBadge />
        </div>
      )}
      {rivalry && (
        <div className="flex items-center justify-center gap-2 rounded-full border border-border bg-surface-raised px-4 py-2 text-sm font-semibold text-text-primary">
          <span>⚔️</span>
          <span>
            @{rivalry.usernameA} <span className="text-accent">{rivalry.winsA}</span>
            {" – "}
            <span className="text-accent">{rivalry.winsB}</span> @{rivalry.usernameB}
          </span>
          {rivalry.ties > 0 && (
            <span className="text-xs font-normal text-text-secondary">({rivalry.ties} tied)</span>
          )}
        </div>
      )}

      {isAdmin && (
        <SponsorToggle comparisonId={comparisonId} initialSponsored={isSponsored} initialLabel={sponsorLabel} />
      )}
      {insights && <CreatorInsights insights={insights} />}
      {editDeadline && (
        <EditDebateWindow
          comparisonId={comparisonId}
          deadline={editDeadline}
          prompt={cardData.prompt ?? ""}
          options={cardData.options.map((o) => ({ id: o.id, label: o.label }))}
        />
      )}

      {isRankedChoice && !hasRanked ? (
        <RankedChoiceVote
          comparisonId={comparisonId}
          options={cardData.options.map((o) => ({ id: o.id, label: o.label, imageUrl: o.imageUrl ?? null }))}
          onSubmitted={() => router.refresh()}
        />
      ) : (
        <ComparisonCard comparison={liveCardData} onVote={handleVote} />
      )}

      {isRankedChoice && hasRanked && (
        <div className="rounded-xl border border-border bg-surface-raised p-4">
          <p className="mb-2 text-sm font-semibold text-text-secondary">Runoff results</p>
          <RankedChoiceResults rounds={rankedResults} />
        </div>
      )}

      {!cardData.votedOptionId && !isRankedChoice && (
        <p className="text-center text-sm text-text-secondary">
          {isPending ? "Voting…" : "Vote to unlock the discussion."}
        </p>
      )}
      {cardData.votedOptionId && funFact && (
        <div className="glass rounded-xl px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-accent">💡 Did you know?</p>
          <p className="mt-1 text-sm leading-relaxed text-text-primary">{funFact}</p>
        </div>
      )}
      {cardData.votedOptionId && (
        <PrivatePickToggle comparisonId={comparisonId} initial={votePrivate} locked={anonymousMode} />
      )}
      {cardData.votedOptionId && <DebateAiOpinion comparisonId={comparisonId} initialOpinion={initialAiOpinion} />}
      {cardData.votedOptionId && globalPulse.length > 0 && (
        <GlobalPulse rows={globalPulse} options={cardData.options.map((o) => ({ id: o.id, label: o.label }))} />
      )}
      {cardData.votedOptionId && sides && (
        <SideSplitComments
          comparisonId={comparisonId}
          sides={sides}
          votedOptionId={cardData.votedOptionId}
          viewerId={viewerId}
          anonymousMode={anonymousMode}
          initialCommentCount={commentCount}
        />
      )}
      <div className="flex items-center justify-center gap-6">
        <button
          onClick={() => setShareOpen(true)}
          className="tap-scale flex items-center gap-1.5 text-sm font-semibold text-accent"
        >
          <ShareIcon size={16} /> Share
        </button>
        <ReportButton targetType="comparison" targetId={comparisonId} />
      </div>
      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        comparisonId={comparisonId}
        heading={shareHeading}
        initialReposted={repostedByMe}
        initialRepostCount={repostCount}
        loggedIn
        onRequireLogin={() => setShareOpen(false)}
        pickOptionId={votePrivate || anonymousMode ? null : cardData.votedOptionId}
      />
    </div>
  );
}
