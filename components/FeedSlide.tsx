"use client";

import { track } from "@/lib/analytics";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { clsx } from "clsx";
import { AnimatePresence, motion, useMotionValue, useTransform, animate, type PanInfo } from "framer-motion";
import { toggleComparisonLikeAction } from "@/lib/actions/likes";
import { postCommentAction } from "@/lib/actions/comments";
import { toggleSaveComparisonAction } from "@/lib/actions/saves";
import { toggleFollowAction } from "@/lib/actions/follows";
import { incrementComparisonViewAction } from "@/lib/actions/viewComparison";
import { Avatar } from "@/components/ui/Avatar";
import { AngleChip, TrendingBadge, VerifiedDebateBadge } from "@/components/VerifiedDebateBadge";
import { LightbulbIcon, SparkleIcon, MoreIcon, SendIcon } from "@/components/ui/icons";
import { OptionZoom } from "@/components/poll/OptionZoom";
import { PollOptions, resolveLayout } from "@/components/poll/PollOptions";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { VerdictBanner } from "@/components/VerdictBanner";
import { ShareSheet } from "@/components/ShareSheet";
import { CallCard } from "@/components/results/CallCard";
import { typeBadge } from "@/lib/debateType";
import { PredictionStatus } from "@/components/results/PredictionStatus";
import { BracketStrip } from "@/components/bracket/BracketStrip";
import { PostOptionsMenu } from "@/components/PostOptionsMenu";
import type { VerdictState } from "@/components/VerdictBadge";
import { SPRING_SNAPPY } from "@/lib/motion";
import { TranslateButton } from "@/components/TranslateButton";
import { useTranslation } from "@/lib/useTranslation";
import { debateText, translateDebate } from "@/lib/translateDebate";
import { buzz, HAPTIC } from "@/lib/haptics";
import { computeVerdict } from "@/lib/verdict";
import { formatCount } from "@/lib/formatCount";
import { formatTimeLeft, isExpired } from "@/lib/countdown";
import { formatRelativeTime } from "@/lib/relativeTime";
import type { FeedComparisonData, FeedOptionData } from "@/lib/feedComparisons";

const VOTE_DISTANCE_THRESHOLD = 110;
const VOTE_VELOCITY_THRESHOLD = 450;

export function FeedSlide({
  comparison: original,
  onVote,
  viewerId = null,
}: {
  comparison: FeedComparisonData;
  onVote: (optionId: string) => void;
  viewerId?: string | null;
}) {
  const router = useRouter();
  const translation = useTranslation("debate", original.id, debateText(original), !!viewerId);
  const comparison = translateDebate(original, translation.texts);
  const { options, votedOptionId } = comparison;
  const hasVoted = !!votedOptionId;
  // Swipe-to-vote only where the poll actually renders as the split.
  const postType = comparison.postType ?? "this_or_that";
  const isYesNo = postType === "yes_no" && options.length === 2;
  const isBinary = options.length === 2 && (isYesNo || resolveLayout(comparison.pollLayout, options) === "split");
  const total = options.reduce((sum, o) => sum + o.voteCount, 0);
  const pctFor = (o: FeedOptionData) => (total > 0 ? Math.round((o.voteCount / total) * 100) : 0);
  const verdict = computeVerdict(options);
  const verdictFor = (o: FeedOptionData): VerdictState =>
    verdict.winnerIds.includes(o.id) ? (verdict.isTie ? "tied" : "winning") : undefined;
  const expired = isExpired(comparison.expiresAt);

  const [liked, setLiked] = useState(comparison.likedByMe);
  const [likeCount, setLikeCount] = useState(comparison.likeCount);
  const [saved, setSaved] = useState(comparison.savedByMe);
  const [likePending, setLikePending] = useState(false);
  const [savePending, setSavePending] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [optionsMenuOpen, setOptionsMenuOpen] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  // Timed polls: right after a first vote, offer "your call" before the split.
  const [callOpen, setCallOpen] = useState(false);
  const closeZoom = useCallback(() => setZoomedImage(null), []);
  const zoomIndex = zoomedImage ? options.findIndex((o) => o.imageUrl === zoomedImage) : -1;
  const isOwnPost = !!viewerId && (comparison.isMine || comparison.creator?.id === viewerId);

  // Opens the owner menu (Pin/Lock/View voters) on your own posts, or the
  // share sheet on other people's - this is the one discoverable entry
  // point for both, since long-press is used per-tile for image zoom
  // instead (a card-wide long-press would fire at the same time as a
  // tile's own long-press and open both at once).
  const openOptionsOrShare = () => {
    if (isOwnPost) setOptionsMenuOpen(true);
    else openShare();
  };

  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-10, 10]);
  const leftGlow = useTransform(x, [-160, 0], [0.85, 0]);
  const rightGlow = useTransform(x, [0, 160], [0, 0.85]);

  const heading = comparison.prompt || options.map((o) => o.label).join(" or ");
  const caption = comparison.caption;
  const captionTruncated = caption && caption.length > 90 && !captionExpanded;

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 1600);
  };

  useEffect(() => {
    const key = `viewed:${comparison.id}`;
    if (typeof window === "undefined" || sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    incrementComparisonViewAction(comparison.id).catch(() => {});
  }, [comparison.id]);

  const vote = (optionId: string) => {
    if (optionId === votedOptionId) return;
    if (!viewerId) {
      router.push("/login");
      return;
    }
    buzz(18);
    animate(x, 0, SPRING_SNAPPY);
    // A prediction pick already is a call; no second guess on top.
    if (!votedOptionId && comparison.expiresAt && !expired && options.length <= 4 && postType !== "prediction" && postType !== "bracket") setCallOpen(true);
    onVote(optionId);
  };

  // Swiping works from anywhere on the slide (see the outer div's onPan/
  // onPanEnd below), not just directly over the tiles - onPan is a pure
  // gesture callback (unlike `drag`) so it doesn't move the element it's
  // attached to; it only drives the shared `x`/`rotate` values that the
  // tile grid alone renders, so only the tiles visually tilt.
  const handlePan = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!isBinary) return;
    // Axis-lock: ignore panning that's more vertical than horizontal so a
    // vertical scroll gesture never gets mistaken for a vote-swipe.
    if (Math.abs(info.offset.x) > Math.abs(info.offset.y)) {
      x.set(info.offset.x);
    }
  };

  const handlePanEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (!isBinary) return;
    // Yes/No swipes like a dating app: right is Yes. This or That swipes
    // toward the side you want (left tile = left swipe).
    const [leftPick, rightPick] = isYesNo ? [options[1].id, options[0].id] : [options[0].id, options[1].id];
    if (info.offset.x < -VOTE_DISTANCE_THRESHOLD || info.velocity.x < -VOTE_VELOCITY_THRESHOLD) {
      vote(leftPick);
    } else if (info.offset.x > VOTE_DISTANCE_THRESHOLD || info.velocity.x > VOTE_VELOCITY_THRESHOLD) {
      vote(rightPick);
    } else {
      animate(x, 0, SPRING_SNAPPY);
    }
  };

  // Double-tap always likes (never unlikes) - matches the familiar
  // Instagram-style pattern where the heart burst plays regardless, but a
  // double-tap on an already-liked post is a no-op on the like state itself.
  const likeViaDoubleTap = () => {
    if (!viewerId || liked || likePending) return;
    toggleLike();
  };

  const toggleLike = () => {
    if (!viewerId) {
      router.push("/login");
      return;
    }
    if (likePending) return;
    const next = !liked;
    setLikePending(true);
    buzz(next ? [...HAPTIC.success] : 8);
    setLiked(next);
    setLikeCount((c) => c + (next ? 1 : -1));
    toggleComparisonLikeAction(comparison.id, next)
      .catch(() => {
        setLiked(!next);
        setLikeCount((c) => c + (next ? -1 : 1));
        showToast("Couldn't like that - try again");
      })
      .finally(() => setLikePending(false));
  };

  const toggleSave = () => {
    if (!viewerId) {
      router.push("/login");
      return;
    }
    if (savePending) return;
    const next = !saved;
    setSavePending(true);
    buzz(next ? 14 : 8);
    setSaved(next);
    showToast(next ? "Saved for later" : "Removed from saved");
    toggleSaveComparisonAction(comparison.id, next)
      .catch(() => {
        setSaved(!next);
        showToast("Couldn't save that - try again");
      })
      .finally(() => setSavePending(false));
  };

  const openShare = async () => {
    buzz(10);
    if (typeof navigator !== "undefined" && navigator.share) {
      const url = `${window.location.origin}/d/${comparison.id}`;
      try {
        await navigator.share({ title: heading, url });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    setShareOpen(true);
  };

  const pill =
    typeBadge(postType, comparison.typeMeta ?? {}, options.length)?.toLowerCase() ??
    (options.length > 2
      ? `${options.length} options`
      : comparison.category
        ? `#${comparison.category.replace(/\s*&\s*/g, "&").replace(/\s+/g, "")}`
        : comparison.hashtags[0]
          ? `#${comparison.hashtags[0]}`
          : null);
  const extraTags = comparison.hashtags.filter((t) => `#${t}`.toLowerCase() !== pill?.toLowerCase());
  const timeLeft = comparison.expiresAt && !expired ? formatTimeLeft(comparison.expiresAt) : null;
  const hasBadges =
    comparison.verified || comparison.trending || !!comparison.angle || comparison.isSponsored || (!!timeLeft && postType !== "prediction");
  const openDetail = () => router.push(`/comparison/${comparison.id}`);
  const votedLabel = options.find((o) => o.id === votedOptionId)?.label;

  return (
    <motion.div
      className="relative flex h-full w-full shrink-0 snap-start flex-col overflow-hidden lg:h-auto lg:border-b lg:border-border lg:pb-4"
      style={{
        touchAction: isBinary ? "pan-y" : undefined,
      }}
      onPan={handlePan}
      onPanEnd={handlePanEnd}
    >
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto pb-4 pt-1 lg:overflow-visible">
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.85 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 26 }}
              className="island absolute left-1/2 top-3 z-20 -translate-x-1/2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold text-text-primary"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>

        {comparison.repostedBy && (
          <p className="label-mono mb-3 px-5 text-text-muted">↻ Reposted by @{comparison.repostedBy}</p>
        )}

        <div className="px-5">
          {!comparison.creator && comparison.isAnonymous ? (
            <div className="flex items-center gap-2.5">
              <Avatar name="Anonymous" masked size={28} />
              <span className="text-sm font-semibold text-text-primary">Anonymous</span>
              {comparison.isMine && <span className="text-sm text-text-muted">(you)</span>}
              <span className="text-sm text-text-muted">{formatRelativeTime(comparison.createdAt)}</span>
              {pill && <span className="tag-pill ml-auto">{pill}</span>}
              <MoreButton onClick={openOptionsOrShare} />
            </div>
          ) : comparison.creator ? (
            <AuthorRow
              creator={comparison.creator}
              followedByMe={comparison.followedByMe}
              viewerId={viewerId}
              createdAt={comparison.createdAt}
              onMore={openOptionsOrShare}
              pill={pill}
            />
          ) : null}
        </div>

        {hasBadges && (
          <div className="mt-3 flex flex-wrap gap-1.5 px-5">
            {comparison.verified && <VerifiedDebateBadge />}
            {comparison.trending && <TrendingBadge />}
            {comparison.angle && <AngleChip angle={comparison.angle} />}
            {comparison.isSponsored && (
              <span className="tag-pill">Sponsored{comparison.sponsorLabel ? ` · ${comparison.sponsorLabel}` : ""}</span>
            )}
            {timeLeft && postType !== "prediction" && postType !== "bracket" && (
              <span className="tag-pill !border-danger/40 !text-danger">Ends {timeLeft.replace(/ left$/, "")}</span>
            )}
          </div>
        )}
        {postType === "bracket" && (
          <BracketStrip className="mx-5 mt-3" meta={comparison.typeMeta ?? {}} expiresAt={comparison.expiresAt} />
        )}
        {comparison.prediction ? (
          <PredictionStatus
            className="mx-5 mt-3"
            comparisonId={comparison.id}
            expiresAt={comparison.expiresAt}
            prediction={comparison.prediction}
            options={options}
            votedOptionId={votedOptionId}
            isOwner={isOwnPost}
          />
        ) : (
          comparison.expiresAt &&
          expired && (
            <div className="mt-3 px-5">
              <VerdictBanner comparisonId={comparison.id} options={options} />
            </div>
          )
        )}

        <PollTitle
          text={heading}
          size={pollTitleSize(heading)}
          onClick={openDetail}
          className={clsx("mx-5 mt-4 shrink-0", translation.offered ? "mb-2" : "mb-[18px]")}
        />
        <TranslateButton translation={translation} className="mx-5 mb-4 shrink-0 self-start" />

        <div className="relative shrink-0 px-3">
          <PollOptions
            options={options}
            layout={comparison.pollLayout}
            hasVoted={hasVoted && !callOpen}
            locked={callOpen}
            votedOptionId={votedOptionId}
            pctFor={pctFor}
            verdictFor={verdictFor}
            onVote={vote}
            onDoubleTap={likeViaDoubleTap}
            onZoom={setZoomedImage}
            postType={postType}
            typeMeta={comparison.typeMeta}
            comparisonId={comparison.id}
            swipe={isBinary ? { x, rotate, leftGlow, rightGlow } : undefined}
          />
          <AnimatePresence>
            {callOpen && (
              <CallCard
                comparisonId={comparison.id}
                options={options}
                pickedLabel={options.find((o) => o.id === votedOptionId)?.label ?? null}
                onDone={(called) => {
                  setCallOpen(false);
                  if (called) showToast(`Called: ${called}. Results when it closes`);
                }}
              />
            )}
          </AnimatePresence>
        </div>

        <div className="mx-5 mt-3.5 flex shrink-0 items-center justify-between gap-3">
          <button type="button" onClick={openDetail} className="tap-scale min-w-0 truncate text-left text-sm text-text-secondary">
            {/* Blind voting: no counts before your own pick, so the crowd
                can't sway it. Closed polls take no votes, so they show. */}
            {!hasVoted && !expired && total > 0 ? (
              <>
                <span className="font-semibold text-text-primary">Vote to see results</span>
                {comparison.commentCount > 0 && (
                  <>
                    {" "}· <b className="font-semibold text-text-primary">{formatCount(comparison.commentCount)}</b> takes
                  </>
                )}
              </>
            ) : total > 0 ? (
              <>
                <AnimatedNumber value={total} className="font-semibold text-text-primary" /> votes
                {hasVoted && votedLabel && options.length > 2 ? (
                  <>
                    {" "}· you picked <b className="font-semibold text-text-primary">{votedLabel}</b>
                  </>
                ) : (
                  <>
                    {" "}· <b className="font-semibold text-text-primary">{formatCount(comparison.commentCount)}</b> takes
                  </>
                )}
              </>
            ) : (
              <span className="font-semibold text-accent">Be the first to vote</span>
            )}
          </button>
          <div className="flex shrink-0 items-center gap-[18px]">
            <FooterAction label={liked ? "Unlike" : "Like"} onClick={toggleLike} active={liked} count={likeCount}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill={liked ? "currentColor" : "none"} aria-hidden>
                <path d="M12 20.5s-7.5-4.6-9.8-9.1C.6 7.9 2.4 4.5 5.9 4c2-.3 3.9.7 6.1 3 2.2-2.3 4.1-3.3 6.1-3 3.5.5 5.3 3.9 3.7 7.4-2.3 4.5-9.8 9.1-9.8 9.1Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
            </FooterAction>
            <FooterAction label="Takes" onClick={openDetail}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M21 12a8 8 0 1 1-3.5-6.6L21 4l-1 4.3A7.96 7.96 0 0 1 21 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </FooterAction>
            <FooterAction label="Share" onClick={openShare} active={comparison.repostedByMe}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M4 12 20 4l-6 16-2.5-7L4 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </FooterAction>
            <FooterAction label={saved ? "Unsave" : "Save"} onClick={toggleSave} active={saved}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill={saved ? "currentColor" : "none"} aria-hidden>
                <path d="M6 4h12v16l-6-4-6 4V4Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
              </svg>
            </FooterAction>
          </div>
        </div>

        {(caption || extraTags.length > 0 || (hasVoted && comparison.funFact)) && (
          <div className="mx-5 mt-3 shrink-0 space-y-2 text-sm text-text-secondary">
            {caption && (
              <p>
                {captionTruncated ? `${caption.slice(0, 90)}…` : caption}{" "}
                {caption.length > 90 && (
                  <button onClick={() => setCaptionExpanded((v) => !v)} className="tap-scale font-semibold text-text-primary">
                    {captionTruncated ? "more" : "less"}
                  </button>
                )}
              </p>
            )}
            {extraTags.length > 0 && (
              <div className="flex flex-wrap gap-x-2.5 font-mono text-xs font-medium uppercase tracking-[0.06em] text-text-muted">
                {extraTags.map((tag) => (
                  <Link key={tag} href={`/hashtag/${tag}`} className="hover:text-accent">
                    #{tag}
                  </Link>
                ))}
              </div>
            )}
            {hasVoted && comparison.funFact && (
              <p className="flex items-start gap-1.5">
                <LightbulbIcon size={14} className="mt-0.5 shrink-0 text-accent" />
                <span>{comparison.funFact}</span>
              </p>
            )}
          </div>
        )}

        <div className="mx-5 mt-3 shrink-0">
          <CommentsPreview
            comparison={comparison}
            revealed={hasVoted || expired}
            viewerId={viewerId}
            onOpen={openDetail}
            onRequireLogin={() => router.push("/login")}
          />
        </div>
      </div>

      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        comparisonId={comparison.id}
        heading={heading}
        initialReposted={comparison.repostedByMe}
        initialRepostCount={comparison.repostCount}
        loggedIn={!!viewerId}
        onRequireLogin={() => {
          setShareOpen(false);
          router.push("/login");
        }}
        pickOptionId={comparison.votePrivate ? null : votedOptionId}
      />
      {isOwnPost && (
        <PostOptionsMenu
          open={optionsMenuOpen}
          onClose={() => setOptionsMenuOpen(false)}
          comparisonId={comparison.id}
          initialPinned={comparison.isPinned}
          initialLocked={comparison.commentsLocked}
        />
      )}
      <OptionZoom
        option={zoomIndex >= 0 ? options[zoomIndex] : null}
        index={zoomIndex}
        canVote={!hasVoted}
        onVote={vote}
        onClose={closeZoom}
      />
    </motion.div>
  );
}

function MoreButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="More options" className="tap-scale -mr-1 shrink-0 p-1 text-text-muted">
      <MoreIcon size={18} />
    </button>
  );
}

function AuthorRow({
  creator,
  followedByMe,
  viewerId,
  createdAt,
  onMore,
  pill,
}: {
  creator: NonNullable<FeedComparisonData["creator"]>;
  followedByMe: boolean;
  viewerId: string | null;
  createdAt: string;
  onMore: () => void;
  pill: string | null;
}) {
  const router = useRouter();
  const [following, setFollowing] = useState(followedByMe);
  const [pending, setPending] = useState(false);
  const isSelf = viewerId === creator.id;

  if (creator.isSeedAccount) {
    return (
      <div className="flex shrink-0 items-center gap-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-fill text-white">
          <SparkleIcon size={14} />
        </div>
        <span className="min-w-0 truncate text-sm font-semibold text-text-primary">This or That</span>
        <span className="shrink-0 text-sm text-text-muted">{formatRelativeTime(createdAt)}</span>
        {pill && <span className="tag-pill ml-auto">{pill}</span>}
        <span className={pill ? undefined : "ml-auto"}>
          <MoreButton onClick={onMore} />
        </span>
      </div>
    );
  }

  const toggleFollow = () => {
    if (!viewerId) {
      router.push("/login");
      return;
    }
    if (pending) return;
    const next = !following;
    setPending(true);
    setFollowing(next);
    buzz(next ? 14 : 8);
    toggleFollowAction(creator.id, next)
      .catch(() => setFollowing(!next))
      .finally(() => setPending(false));
  };

  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Avatar name={creator.username} src={creator.avatarUrl} size={28} />
        <span className="min-w-0 truncate text-sm font-semibold text-text-primary">{creator.username}</span>
      </div>
      <span className="shrink-0 text-sm text-text-muted">{formatRelativeTime(createdAt)}</span>
      {!isSelf && (
        <motion.button
          type="button"
          onClick={toggleFollow}
          whileTap={{ scale: 0.9 }}
          aria-label={following ? "Unfollow" : "Follow"}
          className={clsx("shrink-0 text-sm font-semibold", following ? "text-text-muted" : "text-accent")}
        >
          {following ? "Following" : "Follow"}
        </motion.button>
      )}
      {pill && <span className="tag-pill ml-auto">{pill}</span>}
      <span className={pill ? undefined : "ml-auto"}>
        <MoreButton onClick={onMore} />
      </span>
    </div>
  );
}


function CommentsPreview({
  comparison,
  revealed,
  viewerId,
  onOpen,
  onRequireLogin,
}: {
  comparison: FeedComparisonData;
  /** Blind voting: takes stay hidden until you've picked (or the poll closed). */
  revealed: boolean;
  viewerId: string | null;
  onOpen: () => void;
  onRequireLogin: () => void;
}) {
  const { topComments, commentCount, commentsLocked, votedOptionId, id: comparisonId } = comparison;
  const [draft, setDraft] = useState("");
  const [posting, setPosting] = useState(false);
  const [localCount, setLocalCount] = useState(commentCount);
  const [error, setError] = useState<string | null>(null);
  // Comments are filed under the side you picked (the DB enforces it), so
  // the box only opens once you've voted.
  const needsVote = !!viewerId && !votedOptionId;
  const votedLabel = comparison.options.find((o) => o.id === votedOptionId)?.label ?? null;

  const send = () => {
    const body = draft.trim();
    if (!body || posting) return;
    if (!viewerId) {
      onRequireLogin();
      return;
    }
    if (!votedOptionId) {
      setError("Pick a side first, then tell them why.");
      return;
    }
    setPosting(true);
    setError(null);
    postCommentAction(comparisonId, votedOptionId, body)
      .then((res) => {
        if (res?.error) {
          setError(res.error);
          return;
        }
        setDraft("");
        setLocalCount((c) => c + 1);
        buzz(HAPTIC.tap);
        track("comment_posted", { from: "feed" });
      })
      .catch(() => setError("Couldn't post that - check your connection."))
      .finally(() => setPosting(false));
  };

  if (commentsLocked) {
    return (
      <button
        onClick={onOpen}
        className="tap-scale flex h-11 w-full shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-surface-raised px-3 py-1.5 text-center"
      >
        <p className="text-[11px] font-semibold text-text-secondary">Comments are locked</p>
        <p className="text-[11px] text-text-secondary/70">The creator turned off comments</p>
      </button>
    );
  }

  const topComment = revealed ? topComments[0] : undefined;

  return (
    <div className="flex shrink-0 flex-col rounded-2xl bg-surface-raised px-3 py-2">
      {topComment ? (
        <button onClick={onOpen} className="tap-scale flex items-center gap-1.5 text-left">
          <Avatar name={topComment.author.username} src={topComment.author.avatarUrl} masked={topComment.author.masked} size={18} />
          <p className="min-w-0 flex-1 truncate text-xs text-text-primary">
            <span className="font-semibold">{topComment.author.username}</span>{" "}
            <span className="text-text-secondary">{topComment.body}</span>
          </p>
          {localCount > 1 && <span className="shrink-0 text-[11px] font-semibold text-accent">See all {localCount}</span>}
        </button>
      ) : (
        <p className="text-xs text-text-secondary">
          {votedLabel ? (
            <>
              Nobody&apos;s spoken up yet - be the first to defend{" "}
              <span className="text-text-primary">{votedLabel}</span>{" "}
              <span className="text-accent">+3 rep</span>
            </>
          ) : !revealed && localCount > 0 ? (
            <>
              <span className="text-text-primary">{formatCount(localCount)} {localCount === 1 ? "take" : "takes"}</span> waiting - vote to read them
            </>
          ) : (
            <>No takes yet - vote and drop the first one</>
          )}
        </p>
      )}
      <div className={clsx("flex items-center gap-1.5", topComment && "mt-1.5")}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") send();
          }}
          onFocus={() => {
            if (!viewerId) onRequireLogin();
          }}
          placeholder={needsVote ? "Vote to join the debate…" : "Add a comment…"}
          disabled={needsVote}
          maxLength={2000}
          className="min-w-0 flex-1 rounded-full bg-background px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:outline-none"
        />
        <button
          type="button"
          onClick={send}
          disabled={!draft.trim() || posting}
          aria-label="Post comment"
          className="tap-scale flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-accent disabled:opacity-30"
        >
          <SendIcon size={14} />
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-[11px] text-red-300">{error}</p>}
    </div>
  );
}

function FooterAction({
  label,
  onClick,
  children,
  count,
  active,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  count?: number;
  active?: boolean;
}) {
  const [pulse, setPulse] = useState(0);
  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-pressed={active}
      onClick={() => {
        setPulse((p) => p + 1);
        onClick();
      }}
      whileTap={{ scale: 0.82 }}
      className={clsx("relative flex items-center gap-1 transition-colors", active ? "text-accent" : "text-text-primary")}
    >
      <motion.span
        key={`${active}-${pulse}`}
        initial={{ scale: pulse ? 0.7 : 1 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 650, damping: 12 }}
        className="flex"
      >
        {children}
      </motion.span>
      {!!count && count > 0 && <span className="text-xs font-semibold">{formatCount(count)}</span>}
    </motion.button>
  );
}
