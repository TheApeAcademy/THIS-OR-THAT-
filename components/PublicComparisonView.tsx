"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { VerifiedDebateBadge } from "@/components/VerifiedDebateBadge";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { ShareSheet } from "@/components/ShareSheet";
import { PollOptions } from "@/components/poll/PollOptions";
import { SwipeGallery } from "@/components/poll/SwipeGallery";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import { PublicTopBar } from "@/components/PublicTopBar";
import { InstallPrompt } from "@/components/InstallPrompt";
import { formatCount } from "@/lib/formatCount";
import { formatRelativeTime } from "@/lib/relativeTime";
import { savePendingVote } from "@/lib/pendingVote";

export interface PublicComparisonOption {
  id: string;
  label: string;
  imageUrl: string | null;
  mediaUrl?: string | null;
  mediaType?: "video" | "audio" | null;
  voteCount: number;
}

export interface PublicComparisonComment {
  id: string;
  body: string;
  optionId: string | null;
  likeCount: number;
  author: { username: string; avatarUrl: string | null; masked?: boolean };
}

// Shared links land here signed out. Reading is free, like Reddit: the whole
// poll, the counts and the top takes. Voting, replying and the rest of the
// takes need an account, and a side tapped now is remembered and counted the
// moment they join (see PendingVoteRunner). Layout follows the design file's
// "Sharing" page, section 05.
const VISIBLE_TAKES = 2;

export function PublicComparisonView({
  comparisonId,
  prompt,
  options,
  hashtags,
  viewCount,
  createdAt,
  creator,
  commentsLocked,
  verified = false,
  commentCount,
  topComments,
  shareUrl,
  openGallery = false,
}: {
  comparisonId: string;
  prompt: string | null;
  options: PublicComparisonOption[];
  hashtags: string[];
  viewCount: number;
  createdAt: string;
  creator: { username: string; avatarUrl: string | null; verified: boolean } | null;
  commentsLocked: boolean;
  verified?: boolean;
  commentCount: number;
  topComments: PublicComparisonComment[];
  shareUrl: string;
  /** Arrived from a story: open straight into the full-screen swipe. */
  openGallery?: boolean;
}) {
  const router = useRouter();
  const [shareOpen, setShareOpen] = useState(false);
  const [picked, setPicked] = useState<PublicComparisonOption | null>(null);
  const photoOptions = options.filter((o) => !!o.imageUrl);
  const canGallery = photoOptions.length >= 2;
  const [galleryAt, setGalleryAt] = useState<number | null>(openGallery && photoOptions.length >= 3 ? 0 : null);
  const total = options.reduce((sum, o) => sum + o.voteCount, 0);
  const heading = prompt || options.map((o) => o.label).join(" or ");
  const next = encodeURIComponent(`/comparison/${comparisonId}`);
  const signupHref = `/signup?next=${next}`;
  const loginHref = `/login?next=${next}`;
  const labelFor = (optionId: string | null) => options.find((o) => o.id === optionId)?.label ?? null;

  const pick = (optionId: string) => {
    const o = options.find((x) => x.id === optionId);
    if (!o) return;
    savePendingVote({ comparisonId, optionId: o.id, label: o.label });
    setPicked(o);
  };

  const visible = topComments.slice(0, VISIBLE_TAKES);
  const teased = topComments.slice(VISIBLE_TAKES, VISIBLE_TAKES + 2);
  const hiddenCount = Math.max(0, commentCount - visible.length);
  const kicker = "font-mono text-[11px] uppercase tracking-[0.08em]";

  const takes = !commentsLocked && (
    <section className="mt-2">
      <p className={`${kicker} text-text-muted`}>Top takes</p>
      {visible.length === 0 ? (
        <div className="mt-3 rounded-[22px] border border-border bg-surface-2 p-4">
          <p className="text-[17px] font-semibold tracking-[-0.02em] text-text-primary">No takes yet</p>
          <p className="mt-1 text-[14px] text-text-secondary">Join and be the first to say why.</p>
          <Link href={signupHref} className="tap-scale mt-3 flex h-11 items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white">
            Join the debate
          </Link>
        </div>
      ) : (
        <div className="relative">
          {visible.map((c) => (
            <Take key={c.id} c={c} side={labelFor(c.optionId)} />
          ))}
          {hiddenCount > 0 && (
            <>
              <div aria-hidden="true" className="pointer-events-none select-none opacity-60 blur-[5px]">
                {teased.length > 0
                  ? teased.map((c) => <Take key={c.id} c={c} side={labelFor(c.optionId)} />)
                  : visible.map((c) => <Take key={`t-${c.id}`} c={c} side={labelFor(c.optionId)} />)}
              </div>
              <div className="relative -mt-24 rounded-[22px] border border-border bg-surface-2 p-4 shadow-[0_-30px_40px_var(--background)]">
                <p className="text-[17px] font-semibold tracking-[-0.02em] text-text-primary">
                  {formatCount(hiddenCount)} more {hiddenCount === 1 ? "take" : "takes"} in here
                </p>
                <p className="mb-3 mt-1 text-[14px] text-text-secondary">Join to read them all, reply and pick a side.</p>
                <Link href={signupHref} className="tap-scale flex h-11 items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white">
                  Join the debate
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col gap-3 px-4 pb-10 md:max-w-[1080px]" style={{ paddingTop: "var(--safe-top)" }}>
      <PublicTopBar next={`/d/${comparisonId}`} />

      <div className="md:flex md:justify-center md:gap-10">
        <main className="min-w-0 md:w-[680px]">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-[14px]">
              {creator ? (
                <>
                  <Avatar name={creator.username} src={creator.avatarUrl} size={28} />
                  <span className="font-semibold text-text-primary">{creator.username}</span>
                </>
              ) : (
                <span className="font-semibold text-text-primary">Someone</span>
              )}
              <span className="text-text-muted">{formatRelativeTime(createdAt)}</span>
              {hashtags[0] && (
                <Link
                  href={`/hashtag/${hashtags[0]}`}
                  className="ml-auto whitespace-nowrap rounded-full border border-border px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.06em] text-text-secondary"
                >
                  #{hashtags[0]}
                </Link>
              )}
            </div>
            {verified && <VerifiedDebateBadge className="self-start" />}
            <PollTitle text={heading.endsWith("?") ? heading : `${heading}?`} size={pollTitleSize(heading, 36)} />
            <PollOptions
              options={options.map((o) => ({ ...o }))}
              layout="auto"
              hasVoted={false}
              votedOptionId={picked?.id ?? null}
              pctFor={() => 0}
              onVote={pick}
              onZoom={(url) => setGalleryAt(Math.max(0, photoOptions.findIndex((o) => o.imageUrl === url)))}
              height="clamp(280px, 52dvh, 440px)"
            />
            {photoOptions.length >= 3 && (
              <button
                type="button"
                onClick={() => setGalleryAt(0)}
                className="tap-scale flex h-11 items-center justify-center gap-2 rounded-full border border-border text-[14px] font-semibold text-text-primary"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                </svg>
                See all {photoOptions.length} full screen
              </button>
            )}
          </div>

          <div className="flex items-center justify-between border-b border-border py-3.5 text-[14px] text-text-secondary">
            <span>
              <b className="font-semibold text-text-primary">{formatCount(total)}</b> {total === 1 ? "vote" : "votes"}
              {!commentsLocked && (
                <>
                  {" · "}
                  <b className="font-semibold text-text-primary">{formatCount(commentCount)}</b> {commentCount === 1 ? "take" : "takes"}
                </>
              )}
            </span>
            <span className={`${kicker} text-accent`}>{options.length > 2 ? "Tap to vote" : "Tap a side to vote"}</span>
          </div>

          <div className="mt-3">{takes}</div>
          {commentsLocked && <p className={`${kicker} mt-3 text-text-muted`}>Takes are locked on this poll</p>}

          <div className="mt-6 flex items-center justify-between text-[13px] text-text-muted">
            <span>{formatCount(viewCount)} views</span>
            <button onClick={() => setShareOpen(true)} className="tap-scale font-medium text-text-primary">
              Share this debate
            </button>
          </div>
          <Link href="/explore" className="mt-5 block text-center text-[14px] text-text-secondary">
            Explore more debates →
          </Link>
        </main>

        <aside className="hidden w-[320px] shrink-0 md:block">
          <div className="sticky top-20 rounded-[24px] bg-this p-[22px] text-this-contrast">
            <p className="text-[30px] font-semibold leading-none tracking-[-0.04em]">
              Every choice <span className="serif-or !text-current opacity-60">tells a story.</span>
            </p>
            <p className="mt-2.5 text-[14px] leading-snug opacity-70">
              Vote on the internet’s pettiest debates. Your picks build your Preference DNA.
            </p>
            <Link href={signupHref} className="tap-scale mt-4 flex h-[46px] items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white">
              Join free
            </Link>
            <Link href={loginHref} className="mt-2.5 block text-center text-[13px] opacity-70">
              I have an account
            </Link>
          </div>
        </aside>
      </div>

      {canGallery && (
        <SwipeGallery
          open={galleryAt !== null}
          options={photoOptions}
          heading={heading}
          startIndex={galleryAt ?? 0}
          pickedId={picked?.id ?? null}
          onPick={(id) => {
            setGalleryAt(null);
            pick(id);
          }}
          onClose={() => setGalleryAt(null)}
        />
      )}

      <Sheet open={!!picked} onClose={() => setPicked(null)}>
        {picked && (
          <div className="px-5 pb-[calc(var(--safe-bottom)+28px)] pt-2">
            <span className={`${kicker} inline-flex rounded-full bg-accent-fill px-2.5 py-1.5 font-semibold text-white`}>Your pick · {picked.label}</span>
            <p className="mt-3.5 text-[28px] font-semibold leading-[1.05] tracking-[-0.035em] text-text-primary">
              Lock it in and see <span className="serif-or">who’s</span> with you.
            </p>
            <p className="mb-5 mt-2 text-[15px] text-text-secondary">
              Takes 10 seconds. Your vote counts the moment you’re in.
            </p>
            <Link href={signupHref} className="tap-scale flex h-[50px] items-center justify-center rounded-full bg-this text-[15px] font-semibold text-this-contrast">
              Sign up and vote
            </Link>
            <Link href={loginHref} className="tap-scale mt-2 flex h-[50px] items-center justify-center rounded-full border border-border text-[15px] font-semibold text-text-primary">
              Log in
            </Link>
            <button onClick={() => setPicked(null)} className="mt-3 w-full text-center text-[13px] text-text-muted">
              Just looking
            </button>
          </div>
        )}
      </Sheet>

      <ShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        comparisonId={comparisonId}
        heading={heading}
        initialReposted={false}
        initialRepostCount={0}
        loggedIn={false}
        onRequireLogin={() => {
          setShareOpen(false);
          router.push(signupHref);
        }}
        shareUrl={shareUrl}
        caption={total > 0 ? `${heading} — ${formatCount(total)} ${total === 1 ? "vote" : "votes"} so far on This or That` : heading}
      />

      <InstallPrompt bottomOffset={16} />
    </div>
  );
}

function Take({ c, side }: { c: PublicComparisonComment; side: string | null }) {
  return (
    <div className="flex gap-3 border-b border-border py-3.5">
      <Avatar name={c.author.username} src={c.author.avatarUrl} masked={c.author.masked} size={30} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-[13px]">
          <b className="font-semibold text-text-primary">{c.author.username}</b>
          {side && (
            <span className="max-w-[40%] truncate rounded-full bg-accent-fill px-1.5 font-mono text-[11px] font-semibold uppercase leading-4 tracking-[0.08em] text-white">
              {side}
            </span>
          )}
          {c.likeCount > 0 && <span className="text-text-muted">♡ {formatCount(c.likeCount)}</span>}
        </p>
        <p className="mt-0.5 text-[15px] leading-snug text-text-primary">{c.body}</p>
      </div>
    </div>
  );
}
