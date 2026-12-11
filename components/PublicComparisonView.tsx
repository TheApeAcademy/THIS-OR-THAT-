"use client";

import { useState } from "react";
import { VerifiedDebateBadge } from "@/components/VerifiedDebateBadge";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Avatar } from "@/components/ui/Avatar";
import { ShareSheet } from "@/components/ShareSheet";
import { PollOptions } from "@/components/poll/PollOptions";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import { PublicTopBar } from "@/components/PublicTopBar";
import { InstallPrompt } from "@/components/InstallPrompt";
import { formatCount } from "@/lib/formatCount";
import { formatRelativeTime } from "@/lib/relativeTime";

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
  author: { username: string; avatarUrl: string | null; masked?: boolean };
}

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
}) {
  const router = useRouter();
  const [shareOpen, setShareOpen] = useState(false);
  const total = options.reduce((sum, o) => sum + o.voteCount, 0);
  const heading = prompt || options.map((o) => o.label).join(" or ");
  const nextPath = `/comparison/${comparisonId}`;
  const goToSignup = () => router.push(`/signup?next=${encodeURIComponent(nextPath)}`);
  const goToLogin = () => router.push(`/login?next=${encodeURIComponent(nextPath)}`);

  const label = "font-mono text-[10px] uppercase tracking-[0.12em] text-text-muted";

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col gap-4 px-4 pb-10 md:max-w-5xl" style={{ paddingTop: "var(--safe-top)" }}>
      <PublicTopBar next={`/d/${comparisonId}`} />

      <div className="md:grid md:grid-cols-[1.5fr_1fr] md:items-end md:gap-10">
        <div className="space-y-3">
          {creator && (
            <div className="flex items-center gap-2 text-[13px]">
              <Avatar name={creator.username} src={creator.avatarUrl} size={24} />
              <span className="font-semibold text-text-primary">{creator.username}</span>
              <span className="text-text-muted">shared a poll · {formatRelativeTime(createdAt)}</span>
            </div>
          )}
          {verified && <VerifiedDebateBadge className="self-start" />}
          <PollTitle text={heading.endsWith("?") ? heading : `${heading}?`} size={pollTitleSize(heading, 38)} />
          {hashtags.length > 0 && (
            <div className="flex flex-wrap gap-x-2 font-mono text-[11px] text-text-muted">
              {hashtags.map((tag) => (
                <Link key={tag} href={`/hashtag/${tag}`}>
                  #{tag}
                </Link>
              ))}
            </div>
          )}
          <PollOptions
            options={options.map((o) => ({ ...o }))}
            layout="auto"
            hasVoted={false}
            votedOptionId={null}
            pctFor={() => 0}
            onVote={goToSignup}
            height="clamp(260px, 50dvh, 440px)"
          />
        </div>

        <div className="mt-5 space-y-3 md:mt-0 md:pb-4">
          <p className={label}>{total.toLocaleString()} people have voted</p>
          <p className="text-[26px] font-semibold tracking-[-0.03em] text-text-primary">Vote to see the split.</p>
          <p className="text-[14px] leading-relaxed text-text-secondary">
            Pick a side. Sign up and your vote starts your Preference DNA.
          </p>
          <button
            onClick={goToSignup}
            className="tap-scale h-12 w-full rounded-full bg-accent text-[15px] font-semibold text-white"
          >
            Sign up to vote
          </button>
          <button
            onClick={goToLogin}
            className="tap-scale h-12 w-full rounded-full border border-border text-[15px] font-medium text-text-primary"
          >
            I have an account
          </button>
          <div className="flex items-center justify-between pt-1 text-[12px] text-text-muted">
            <span>{formatCount(viewCount)} views</span>
            <button onClick={() => setShareOpen(true)} className="tap-scale font-medium text-text-primary">
              Share
            </button>
          </div>
        </div>
      </div>

      <section className="mt-4">
        <p className={label}>
          {commentsLocked ? "Comments are locked" : `Takes${commentCount > 0 ? ` · ${formatCount(commentCount)}` : ""}`}
        </p>
        {!commentsLocked &&
          (topComments.length > 0 ? (
            topComments.map((c) => (
              <div key={c.id} className="flex items-start gap-2.5 border-b border-border py-3">
                <Avatar name={c.author.username} src={c.author.avatarUrl} masked={c.author.masked} size={28} />
                <p className="min-w-0 flex-1 text-[14px] leading-snug text-text-primary">
                  <span className="font-semibold">{c.author.username}</span>{" "}
                  <span className="text-text-secondary">{c.body}</span>
                </p>
              </div>
            ))
          ) : (
            <p className="py-3 text-[14px] text-text-secondary">No takes yet. Be first.</p>
          ))}
        <Link href="/explore" className="mt-4 block text-center text-[13px] text-text-secondary">
          Explore more polls →
        </Link>
      </section>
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
          goToSignup();
        }}
        shareUrl={shareUrl}
        caption={total > 0 ? `${heading} — ${formatCount(total)} votes so far on This or That` : heading}
      />

      <InstallPrompt bottomOffset={16} />
    </div>
  );
}
