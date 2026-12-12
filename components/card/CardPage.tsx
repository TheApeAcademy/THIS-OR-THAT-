"use client";

import { useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { clsx } from "clsx";
import { CardView } from "@/components/card/CardView";
import { CardShareSheet } from "@/components/card/CardShareSheet";
import { CardEngagement } from "@/components/CardEngagement";
import { CompareForm } from "@/components/CompareForm";
import { CardFollowButton } from "@/components/CardFollowButton";
import { CardViewTracker } from "@/components/CardViewTracker";
import { SOCIAL_PLATFORMS } from "@/components/ui/SocialIcons";
import { LockIcon } from "@/components/ui/icons";
import type { CardCommentNode } from "@/lib/commentTree";
import type { SocialLinks } from "@/lib/actions/profile";
import { updateCardStyleAction, updateCardThemeAction } from "@/lib/actions/card";
import { CARD_THEMES, cardThemePalette, type CardTheme } from "@/lib/cardThemes";
import { CARD_STYLES, type CardFaceData, type CardStyle } from "@/lib/cardStyles";

const Avatar3DViewer = dynamic(() => import("@/components/Avatar3DViewer").then((m) => m.Avatar3DViewer), { ssr: false });

export interface CardPageRow {
  slug: string;
  label: string;
  emoji: string | null;
  pct: number;
  percentile?: number;
  sampleSize?: number;
  deltaPct?: number;
}

export interface CardPageProps {
  face: CardFaceData;
  rows: CardPageRow[];
  style: CardStyle;
  theme: string;
  shareDna: boolean;
  slug: string;
  cardId: string;
  bio: string | null;
  followers: number;
  socialLinks: SocialLinks;
  avatarModelUrl: string | null;
  isOwner: boolean;
  isPro: boolean;
  isAuthed: boolean;
  viewerId: string | null;
  viewerUsername: string | null;
  viewerAvatarUrl: string | null;
  profileUserId: string;
  followedByMe: boolean;
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  comments: CardCommentNode[];
}

// Card v2 · The card page. Desktop: the card on the left (sticky, flips,
// look + theme for the owner), everything else on the right. Mobile: card,
// one action row, then DNA and Comments as tabs.
export function CardPage(p: CardPageProps) {
  const [style, setStyle] = useState<CardStyle>(p.style);
  const [theme, setTheme] = useState<string>(p.theme);
  const [shareOpen, setShareOpen] = useState(false);
  const [tab, setTab] = useState<"dna" | "comments">("dna");
  const [, startTransition] = useTransition();
  const palette = cardThemePalette(theme);
  const { face } = p;
  const socials = SOCIAL_PLATFORMS.filter((s) => p.socialLinks[s.key]);

  const pickStyle = (next: CardStyle) => {
    const prev = style;
    setStyle(next);
    startTransition(() => updateCardStyleAction(next).catch(() => setStyle(prev)));
  };
  const pickTheme = (next: CardTheme) => {
    if (CARD_THEMES[next].pro && !p.isPro) return;
    const prev = theme;
    setTheme(next);
    startTransition(() => updateCardThemeAction(next).catch(() => setTheme(prev)));
  };

  const media = p.avatarModelUrl ? (
    <Avatar3DViewer url={p.avatarModelUrl} className="absolute inset-0 h-full w-full" autoRotate interactive={false} standing />
  ) : undefined;

  const stats: { value: string; label: string; tone?: string }[] = [{ value: String(face.votes), label: face.votes === 1 ? "Vote" : "Votes" }];
  if (face.streak > 0) stats.push({ value: String(face.streak), label: "Day streak", tone: "text-[#f2a23a]" });
  if (face.trivia && face.trivia.total > 0) stats.push({ value: `${face.trivia.correct}/${face.trivia.total}`, label: "Trivia" });
  if (face.rank) stats.push({ value: `#${face.rank}`, label: "Trivia rank", tone: "text-accent" });

  const dnaPanel = (
    <section className="rounded-[22px] border border-border bg-surface p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[17px] font-semibold text-text-primary">Preference DNA</h2>
        {face.showDna && p.rows.length > 0 && <span className="label-mono text-text-muted">VS EVERYONE</span>}
      </div>
      {face.showDna && face.archetype && <p className="serif-or mt-1 text-[19px] text-text-primary">{face.archetype}</p>}
      {face.showDna && face.summary && <p className="mt-1 text-[14px] leading-relaxed text-text-secondary">{face.summary}</p>}
      {!face.showDna ? (
        <p className="mt-3 text-[14px] text-text-secondary">@{face.username} keeps their Preference DNA private.</p>
      ) : p.rows.length === 0 ? (
        <p className="mt-3 text-[14px] text-text-secondary">No votes yet. A few votes in, the DNA shows up here.</p>
      ) : (
        <DnaTable rows={p.rows} />
      )}
    </section>
  );

  const comparePanel = !p.isOwner && (
    <section id="compare" className="scroll-mt-24 rounded-[22px] border border-border bg-surface p-5">
      <CompareForm withUsername={face.username} viewerUsername={p.viewerUsername} />
    </section>
  );

  const commentsPanel = (
    <section className="flex flex-col gap-3">
      <CardEngagement
        cardId={p.cardId}
        shareSlug={p.slug}
        initialLikeCount={p.likeCount}
        likedByMe={p.likedByMe}
        isAuthed={p.isAuthed}
        viewerUsername={p.viewerUsername}
        viewerAvatarUrl={p.viewerAvatarUrl}
        comments={p.comments}
        commentCount={p.commentCount}
      />
    </section>
  );

  const actions = (
    <div className="flex flex-wrap gap-2">
      {p.isOwner ? (
        <>
          <button type="button" onClick={() => setShareOpen(true)} className="tap-scale h-11 flex-1 rounded-full bg-accent-fill px-6 text-[15px] font-semibold text-white sm:flex-none">
            Share card
          </button>
          <Link href="/profile/settings" className="tap-scale flex h-11 items-center rounded-full border border-border-strong px-5 text-[15px] font-semibold text-text-primary">
            Edit card
          </Link>
        </>
      ) : (
        <>
          <div className="flex-1 sm:flex-none [&>button]:mx-0 [&>button]:h-11 [&>button]:w-full [&>button]:justify-center sm:[&>button]:w-auto sm:[&>button]:px-7">
            <CardFollowButton profileUserId={p.profileUserId} viewerId={p.viewerId} initialFollowing={p.followedByMe} />
          </div>
          <button type="button" onClick={() => setShareOpen(true)} className="tap-scale h-11 rounded-full border border-border-strong px-5 text-[15px] font-semibold text-text-primary">
            Share
          </button>
          <a href="#compare" className="tap-scale flex h-11 items-center rounded-full border border-border-strong px-5 text-[15px] font-semibold text-text-primary lg:hidden">
            Compare
          </a>
        </>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-md px-4 pb-16 pt-5 lg:max-w-[1180px] lg:px-10 lg:pt-10">
      <CardViewTracker cardId={p.cardId} />
      <div className="lg:grid lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-14 xl:gap-20">
        {/* Left: the card */}
        <aside className="lg:sticky lg:top-10 lg:self-start">
          <div className={clsx("mx-auto", style === "passport" ? "max-w-[460px]" : "max-w-[340px] lg:max-w-[360px]")}>
            <CardView style={style} data={face} palette={palette} media={style === "trading" ? media : undefined} />
          </div>
          {p.isOwner && (
            <div className="mx-auto mt-5 max-w-[360px] rounded-[20px] border border-border bg-surface p-4">
              <p className="label-mono text-text-muted">Look</p>
              <div className="mt-2 grid grid-cols-4 gap-1 rounded-full bg-surface-2 p-1">
                {CARD_STYLES.map((s) => (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => pickStyle(s.key)}
                    aria-pressed={style === s.key}
                    title={s.hint}
                    className={clsx(
                      "h-9 rounded-full text-[13px] font-semibold transition-colors",
                      style === s.key ? "bg-surface-raised text-text-primary shadow-sm" : "text-text-secondary hover:text-text-primary"
                    )}
                  >
                    {s.short}
                  </button>
                ))}
              </div>
              <p className="label-mono mt-4 text-text-muted">Theme</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(Object.keys(CARD_THEMES) as CardTheme[]).map((k) => {
                  const locked = CARD_THEMES[k].pro && !p.isPro;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => pickTheme(k)}
                      aria-label={locked ? `${CARD_THEMES[k].label} theme (Pro)` : `${CARD_THEMES[k].label} theme`}
                      aria-pressed={theme === k}
                      title={locked ? `${CARD_THEMES[k].label}: Pro` : CARD_THEMES[k].label}
                      className={clsx(
                        "tap-scale flex h-7 w-7 items-center justify-center rounded-full ring-offset-2 ring-offset-surface",
                        theme === k && "ring-2 ring-text-primary",
                        locked && "opacity-50"
                      )}
                      style={{ background: CARD_THEMES[k].swatch }}
                    >
                      {locked && <LockIcon size={11} className="text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Right: who, stats, DNA, compare, comments */}
        <div className="mt-6 flex min-w-0 flex-col gap-4 lg:mt-0">
          <header className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
            <div className="min-w-0">
              <h1 className="break-words text-[28px] font-semibold leading-[1.05] tracking-[-0.03em] text-text-primary lg:text-[36px]">{face.name}</h1>
              <p className="mt-1.5 break-words text-[14px] text-text-secondary">
                @{face.username}
                {p.bio ? ` · ${p.bio}` : ""} · {p.followers} {p.followers === 1 ? "follower" : "followers"}
              </p>
              {socials.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {socials.map((s) => (
                    <a
                      key={s.key}
                      href={p.socialLinks[s.key]}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      title={s.label}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-text-secondary transition-colors hover:text-text-primary"
                    >
                      <s.icon size={15} />
                    </a>
                  ))}
                </div>
              )}
            </div>
            <div className="shrink-0">{actions}</div>
          </header>

          <div className={clsx("grid gap-2.5", stats.length >= 4 ? "grid-cols-2 sm:grid-cols-4" : stats.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
            {stats.map((s) => (
              <div key={s.label} className="rounded-[18px] border border-border bg-surface px-4 py-3.5">
                <p className={clsx("text-[24px] font-semibold leading-none tracking-tight text-text-primary", s.tone)}>{s.value}</p>
                <p className="label-mono mt-2 text-text-muted">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Mobile: DNA / Comments tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1 lg:hidden" role="tablist">
            {(["dna", "comments"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={clsx("h-9 rounded-full text-[14px] font-semibold", tab === t ? "bg-surface-raised text-text-primary shadow-sm" : "text-text-secondary")}
              >
                {t === "dna" ? "DNA" : `Comments${p.commentCount ? ` · ${p.commentCount}` : ""}`}
              </button>
            ))}
          </div>

          <div className={clsx("flex flex-col gap-4", tab !== "dna" && "hidden lg:flex")}>
            {dnaPanel}
            <div className="lg:hidden">{comparePanel}</div>
          </div>
          <div className={clsx("lg:hidden", tab !== "comments" && "hidden")}>{commentsPanel}</div>

          <div className={clsx("hidden gap-4 lg:grid", comparePanel ? "lg:grid-cols-2" : "lg:grid-cols-1")}>
            {comparePanel && <div>{comparePanel}</div>}
            <div className="min-w-0">{commentsPanel}</div>
          </div>
        </div>
      </div>

      <CardShareSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        slug={p.slug}
        username={face.username}
        isOwner={p.isOwner}
        initialShareDna={p.shareDna}
        qrDataUrl={face.qr}
      />
    </div>
  );
}

function standing(r: CardPageRow): { text: string; good: boolean } {
  if (r.percentile === undefined || (r.sampleSize ?? 0) < 15) return { text: "", good: false };
  const top = Math.max(1, 100 - Math.round(r.percentile));
  if (top <= 35) return { text: `Top ${top}%`, good: true };
  if (top <= 65) return { text: "About average", good: false };
  return { text: "Below average", good: false };
}

function DnaTable({ rows }: { rows: CardPageRow[] }) {
  const max = Math.max(1, ...rows.map((r) => r.pct));
  return (
    <div className="mt-3">
      {rows.slice(0, 10).map((r) => {
        const s = standing(r);
        return (
          <div
            key={r.slug}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 border-t border-border py-3 sm:grid-cols-[150px_minmax(0,1fr)_52px_130px] sm:gap-x-4"
          >
            <span className="truncate text-[14px] font-semibold text-text-primary">
              {r.emoji ? `${r.emoji} ` : ""}
              {r.label}
            </span>
            <div className="order-3 col-span-2 h-2 rounded-full bg-surface-2 sm:order-none sm:col-span-1">
              <div className="h-2 rounded-full bg-accent" style={{ width: `${Math.max(3, (r.pct / max) * 100)}%` }} />
            </div>
            <span className="text-right font-mono text-[13px] text-text-primary">{Math.round(r.pct)}%</span>
            <span className={clsx("order-4 col-span-2 text-[12px] sm:order-none sm:col-span-1", s.good ? "text-success" : "text-text-muted", !s.text && !(r.deltaPct && Math.abs(r.deltaPct) <= 25) && "hidden sm:block")}>
              {s.text}
              {r.deltaPct && Math.abs(r.deltaPct) <= 25 ? (
                <span className={clsx("ml-1.5", r.deltaPct > 0 ? "text-success" : "text-danger")}>
                  {r.deltaPct > 0 ? "↑" : "↓"}
                  {Math.abs(r.deltaPct)}
                </span>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
