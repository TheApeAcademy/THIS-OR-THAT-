"use client";

import { PredictionStatus } from "@/components/results/PredictionStatus";
import { BracketStrip } from "@/components/bracket/BracketStrip";
import { useRouter } from "next/navigation";
import { TranslateButton } from "@/components/TranslateButton";
import { useTranslation } from "@/lib/useTranslation";
import { debateText, translateDebate } from "@/lib/translateDebate";
import { useEffect, useState, useTransition } from "react";
import { ComparisonCard, type ComparisonCardData } from "@/components/ComparisonCard";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import { PrivatePickToggle } from "@/components/PrivatePickToggle";
import { AngleChip, TrendingBadge, VerifiedDebateBadge } from "@/components/VerifiedDebateBadge";
import { isExpired } from "@/lib/countdown";
import { SideSplitComments, type SideData } from "@/components/SideSplitComments";
import { ReportButton } from "@/components/ReportButton";
import { ShareSheet } from "@/components/ShareSheet";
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
  /** Verified topic (sustained heat, see 0107). */
  verified?: boolean;
  verifiedSince?: string | null;
  trending?: boolean;
  /** This debate is an angle on a bigger topic. */
  angle?: string | null;
  parentTopic?: { id: string; prompt: string | null } | null;
  angles?: { id: string; angle: string; votes: number }[];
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
  /** Attribution for stock/Wikimedia photos (their licences require it). */
  photoCredits?: string[];
  /** Viewer posted this (settles predictions). */
  isOwner?: boolean;
}

export function ComparisonDetail({
  comparisonId,
  cardData: originalCard,
  sides: originalSides,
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
  verifiedSince = null,
  trending = false,
  angle = null,
  parentTopic = null,
  angles = [],
  funFact: originalFunFact = null,
  sponsorLabel = null,
  initialAiOpinion = null,
  globalPulse = [],
  insights = null,
  postType = "this_or_that",
  hasRanked = false,
  rankedResults = [],
  editDeadline = null,
  photoCredits = [],
  isOwner = false,
}: ComparisonDetailProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [shareOpen, setShareOpen] = useState(false);
  const translation = useTranslation("debate", comparisonId, debateText(originalCard));
  const cardData = translateDebate(originalCard, translation.texts);
  const funFact = (originalFunFact && translation.texts?.fun_fact) || originalFunFact;
  const sides = originalSides?.map((s) => ({ ...s, label: translation.texts?.[s.optionId] ?? s.label })) ?? null;
  const liveOptions = useLiveVoteCounts(comparisonId, originalCard.options);
  const liveCardData =
    liveOptions === originalCard.options ? cardData : translateDebate({ ...originalCard, options: liveOptions }, translation.texts);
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

  const totalVotes = liveCardData.options.reduce((n, o) => n + o.voteCount, 0);
  // Blind voting: the count shows once you've picked (or the poll closed).
  const revealed = !!cardData.votedOptionId || (isRankedChoice && hasRanked) || isExpired(cardData.expiresAt ?? null);
  const meta = [
    cardData.category ? `#${cardData.category.replace(/\s+/g, "")}` : null,
    revealed ? `${totalVotes.toLocaleString("en")} ${totalVotes === 1 ? "vote" : "votes"}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 pb-6 lg:max-w-none lg:px-5">
      <div className="sticky top-0 z-10 -mx-4 flex items-center justify-between bg-background/90 px-4 py-2.5 backdrop-blur-xl">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? router.back() : router.push("/home"))}
          aria-label="Back"
          className="tap-scale -ml-1.5 flex h-9 w-9 items-center justify-center rounded-full text-text-primary"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="m15 5-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <span className="label-mono truncate px-2 text-text-muted">{meta}</span>
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          aria-label="Share"
          className="tap-scale -mr-1.5 flex h-9 w-9 items-center justify-center rounded-full text-text-primary"
        >
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path d="M4 12 20 4l-6 16-2.5-7L4 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {/* S1-Poll (Claude Design): on desktop the poll sits left and the takes right. */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-start lg:gap-8">
      <div className="min-w-0 space-y-4">
      {(verified || trending || angle) && (
        <div className="flex flex-wrap gap-1.5">
          {verified && <VerifiedDebateBadge since={verifiedSince} />}
          {trending && <TrendingBadge />}
          {angle && <AngleChip angle={angle} />}
        </div>
      )}
      {parentTopic && (
        <a
          href={`/comparison/${parentTopic.id}`}
          className="block text-xs text-text-secondary underline-offset-2 hover:underline"
        >
          An angle on: <span className="font-semibold text-text-primary">{parentTopic.prompt || "the original debate"}</span> →
        </a>
      )}
      {rivalry && (
        <div className="flex items-center justify-center gap-2 rounded-full bg-surface-raised px-4 py-2 text-sm font-semibold text-text-primary">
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

      {photoCredits.length > 0 && (
        <p className="font-mono text-[11px] leading-snug text-text-muted">Photos · {photoCredits.join(" · ")}</p>
      )}

      {angles.length > 0 && (
        <div className="space-y-1.5">
          <p className="label-mono text-text-muted">More angles on this topic</p>
          <div className="flex flex-wrap gap-1.5">
            {angles.map((a) => (
              <a
                key={a.id}
                href={`/comparison/${a.id}`}
                className="tap-scale rounded-full bg-surface-raised px-3 py-1.5 text-xs font-semibold text-text-primary"
              >
                {a.angle} <span className="text-text-secondary">· {a.votes}</span>
              </a>
            ))}
          </div>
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
          prompt={originalCard.prompt ?? ""}
          options={originalCard.options.map((o) => ({ id: o.id, label: o.label }))}
        />
      )}

      {postType === "bracket" && cardData.typeMeta && (
        <BracketStrip meta={cardData.typeMeta} expiresAt={cardData.expiresAt ?? null} />
      )}

      {cardData.prediction && (
        <PredictionStatus
          comparisonId={comparisonId}
          expiresAt={cardData.expiresAt ?? null}
          prediction={cardData.prediction}
          options={liveCardData.options}
          votedOptionId={cardData.votedOptionId ?? null}
          isOwner={isOwner}
        />
      )}

      {isRankedChoice && !hasRanked ? (
        <>
          {cardData.prompt && <PollTitle text={cardData.prompt} size={pollTitleSize(cardData.prompt, 30)} className="mt-2 px-1" />}
          <TranslateButton translation={translation} className="px-1" />
          <RankedChoiceVote
            comparisonId={comparisonId}
            options={cardData.options.map((o) => ({ id: o.id, label: o.label, imageUrl: o.imageUrl ?? null }))}
            onSubmitted={() => router.refresh()}
          />
        </>
      ) : (
        <ComparisonCard comparison={liveCardData} onVote={handleVote} variant="detail" afterTitle={<TranslateButton translation={translation} className="-mt-2 mb-4 px-1" />} />
      )}

      {isRankedChoice && hasRanked && (
        <div className="rounded-[20px] bg-surface-raised p-4">
          <p className="label-mono mb-3 text-text-muted">Runoff results</p>
          <RankedChoiceResults rounds={rankedResults} />
        </div>
      )}

      {!cardData.votedOptionId && !isRankedChoice && (
        <p className="text-center text-sm text-text-secondary">
          {isPending ? "Voting…" : "Vote to unlock the discussion."}
        </p>
      )}
      {cardData.votedOptionId && funFact && (
        <div className="rounded-[20px] bg-surface-raised p-4">
          <p className="label-mono text-accent">Did you know</p>
          <p className="mt-2 text-[15px] leading-relaxed text-text-primary">{funFact}</p>
        </div>
      )}
      {cardData.votedOptionId && (
        <PrivatePickToggle comparisonId={comparisonId} initial={votePrivate} locked={anonymousMode} />
      )}
      {cardData.votedOptionId && <DebateAiOpinion comparisonId={comparisonId} initialOpinion={initialAiOpinion} />}
      {cardData.votedOptionId && globalPulse.length > 0 && (
        <GlobalPulse rows={globalPulse} options={cardData.options.map((o) => ({ id: o.id, label: o.label }))} />
      )}
      </div>
      <div className="mt-4 min-w-0 space-y-4 lg:sticky lg:top-16 lg:mt-0">
      {!cardData.votedOptionId && !isRankedChoice && (
        <div className="hidden rounded-[20px] border border-dashed border-border-strong p-8 text-center lg:block">
          <p className="text-[17px] font-semibold text-text-primary">Takes unlock when you vote</p>
          <p className="mt-1.5 text-[14px] text-text-secondary">Pick a side to read what both camps are saying.</p>
        </div>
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
      <div className="flex items-center justify-center gap-6 pt-2">
        <ReportButton targetType="comparison" targetId={comparisonId} />
      </div>
      </div>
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
