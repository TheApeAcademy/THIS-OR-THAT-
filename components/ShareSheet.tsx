"use client";

import { track } from "@/lib/analytics";

import { useEffect, useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Toggle } from "@/components/ui/Toggle";
import { toggleRepostAction } from "@/lib/actions/reposts";
import { buzz, HAPTIC } from "@/lib/haptics";

// TikTok-style: repost isn't its own button in the action rail, it's the
// top row of the same Share sheet everything else lives in.
function withSource(url: string, source: string): string {
  if (!url) return url;
  return `${url}${url.includes("?") ? "&" : "?"}source=${source}`;
}

export function ShareSheet({
  open,
  onClose,
  comparisonId,
  heading,
  initialReposted,
  initialRepostCount,
  loggedIn,
  onRequireLogin,
  shareUrl,
  caption,
  pickOptionId,
  mood,
}: {
  open: boolean;
  onClose: () => void;
  comparisonId: string;
  heading: string;
  initialReposted: boolean;
  initialRepostCount: number;
  loggedIn: boolean;
  /** Called instead of reposting when the viewer isn't signed in. */
  onRequireLogin: () => void;
  /** Overrides the default /comparison/[id] link - e.g. the public /d/[id] link for external sharing. */
  shareUrl?: string;
  /** Overrides the default heading-only caption used for platform share text. */
  caption?: string;
  /** The sharer's own (non-private) pick - offered as a "MY PICK" badge on the story card. */
  pickOptionId?: string | null;
  /** Result shares: the story card leads with "I CALLED IT" / "TEAM X%". */
  mood?: "called" | "team" | null;
}) {
  const [reposted, setReposted] = useState(initialReposted);
  const [repostCount, setRepostCount] = useState(initialRepostCount);
  const [pending, setPending] = useState(false);
  const [copyLabel, setCopyLabel] = useState("Copy link");
  const [canShare, setCanShare] = useState(false);
  const [igLabel, setIgLabel] = useState("Instagram");
  const [showPick, setShowPick] = useState(true);
  const [card, setCard] = useState<{ key: string; file: File; preview: string } | null>(null);
  const [cardError, setCardError] = useState(false);
  const [cardLabel, setCardLabel] = useState<string | null>(null);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setCanShare(typeof navigator !== "undefined" && "share" in navigator);
    }, 0);
    return () => clearTimeout(timeout);
  }, []);

  // Defaults to the public /d/[id] link, not /comparison/[id] - the latter
  // is auth-gated, so a recipient without an account would just hit a
  // login wall instead of seeing the debate.
  const url = shareUrl ?? (typeof window !== "undefined" ? `${window.location.origin}/d/${comparisonId}` : "");
  // A question alone reads like spam in a chat; the hook makes it an invite.
  const text = caption ?? `${heading}\nPick a side 👇`;

  // Story card: a 9:16 image of the post itself (WhatsApp Status, Snapchat,
  // IG Stories), with the link riding along in the caption / clipboard.
  // Rendered as soon as the sheet opens so the tap can go straight into
  // navigator.share while the browser still counts it as a user gesture.
  const pick = pickOptionId && showPick ? pickOptionId : null;
  const cardKey = `${comparisonId}:${pick ?? ""}:${mood ?? ""}`;
  useEffect(() => {
    if (!open || card?.key === cardKey) return;
    let cancelled = false;
    const qs = new URLSearchParams();
    if (pick) qs.set("pick", pick);
    if (mood) qs.set("mood", mood);
    const src = `/d/${comparisonId}/card${qs.size ? `?${qs}` : ""}`;
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        if (cancelled) return;
        const file = new File([blob], `this-or-that.${blob.type === "image/png" ? "png" : "jpg"}`, { type: blob.type || "image/jpeg" });
        setCard((prev) => {
          if (prev) URL.revokeObjectURL(prev.preview);
          return { key: cardKey, file, preview: URL.createObjectURL(blob) };
        });
        setCardError(false);
      })
      .catch(() => !cancelled && setCardError(true));
    return () => {
      cancelled = true;
    };
  }, [open, cardKey, comparisonId, pick, mood, card?.key]);

  const flashCardLabel = (label: string) => {
    setCardLabel(label);
    setTimeout(() => setCardLabel(null), 2200);
  };

  const shareCard = async () => {
    if (!card || card.key !== cardKey) return;
    const link = withSource(url, "story");
    const files = [card.file];
    buzz(HAPTIC.tap);
    if (typeof navigator !== "undefined" && navigator.canShare?.({ files })) {
      // Stories apps drop the caption, so the link also goes on the
      // clipboard - paste it as a link sticker.
      navigator.clipboard?.writeText(link).catch(() => {});
      try {
        await navigator.share({ files, text: `${text}\n${link}` });
        track("share", { kind: "story_card" });
        flashCardLabel("Link copied - add it as a sticker");
      } catch (err) {
        if ((err as Error)?.name !== "AbortError") flashCardLabel("Couldn't open share");
      }
      return;
    }
    // Desktop / no file sharing: save the image, copy the link.
    const a = document.createElement("a");
    a.href = card.preview;
    a.download = card.file.name;
    a.click();
    try {
      await navigator.clipboard.writeText(link);
      flashCardLabel("Saved image · link copied");
    } catch {
      flashCardLabel("Image saved");
    }
  };

  const toggleRepost = () => {
    if (!loggedIn) {
      onRequireLogin();
      return;
    }
    if (pending) return;
    const next = !reposted;
    setPending(true);
    buzz(next ? [...HAPTIC.success] : 8);
    setReposted(next);
    setRepostCount((c) => c + (next ? 1 : -1));
    toggleRepostAction(comparisonId, next)
      .catch(() => {
        setReposted(!next);
        setRepostCount((c) => c + (next ? -1 : 1));
      })
      .finally(() => setPending(false));
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyLabel("Copied!");
      buzz(HAPTIC.tap);
      setTimeout(() => setCopyLabel("Copy link"), 1500);
    } catch {
      setCopyLabel("Couldn't copy");
      setTimeout(() => setCopyLabel("Copy link"), 1500);
    }
  };

  const nativeShare = async () => {
    if (!navigator.share) return;
    try {
      await navigator.share({ title: heading, text, url });
      track("share", { kind: "link" });
    } catch {
      // user cancelled - no-op
    }
  };

  const openLink = (href: string) => {
    buzz(HAPTIC.tap);
    window.open(href, "_blank", "noopener,noreferrer");
  };

  const shareToWhatsapp = () =>
    // Link on its own line: WhatsApp builds the preview card from it.
    openLink(`https://wa.me/?text=${encodeURIComponent(`${text}\n${withSource(url, "whatsapp")}`)}`);

  const shareToTelegram = () =>
    openLink(
      `https://t.me/share/url?url=${encodeURIComponent(withSource(url, "telegram"))}&text=${encodeURIComponent(text)}`
    );

  const shareToX = () =>
    openLink(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(withSource(url, "x"))}`
    );

  // Instagram has no direct-post URL scheme (Meta's Graph API requires app
  // review for that) - the honest graceful-degrade is handing the caption +
  // link to the native OS share sheet (Instagram shows up there on mobile),
  // and falling back to "copy it yourself" where no native sheet exists.
  const shareToInstagram = async () => {
    const igUrl = withSource(url, "instagram");
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: heading, text, url: igUrl });
        return;
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${igUrl}`);
      setIgLabel("Copied - paste in Instagram");
      buzz(HAPTIC.tap);
      setTimeout(() => setIgLabel("Instagram"), 2000);
    } catch {
      setIgLabel("Couldn't copy");
      setTimeout(() => setIgLabel("Instagram"), 2000);
    }
  };

  return (
    <Sheet open={open} onClose={onClose}>
      <p className="text-[22px] font-semibold tracking-[-0.03em] text-text-primary">Share this poll</p>

      <div className="mt-4 flex items-center gap-3 rounded-[16px] bg-background p-3">
        <span className="relative flex h-14 w-10 shrink-0 overflow-hidden rounded-[8px] bg-surface-2">
          {card ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full gap-0.5 p-1" aria-hidden>
              <span className="flex-1 rounded-l-[5px] rounded-r-[2px] bg-this" />
              <span className="flex-1 rounded-l-[2px] rounded-r-[5px] bg-accent" />
            </span>
          )}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-text-primary">{cardLabel ?? heading}</p>
          <p className="truncate text-[12px] text-text-secondary">
            {cardError
              ? "Couldn't make the story card"
              : pickOptionId
                ? showPick
                  ? "Including my pick"
                  : "Include my pick"
                : card && card.key === cardKey
                  ? "Story card ready"
                  : "Making your story card…"}
          </p>
        </div>
        {pickOptionId && <Toggle checked={showPick} onChange={setShowPick} label="Include my pick" />}
      </div>

      <div className="mt-4 grid grid-cols-4 gap-y-4">
        <ShareTarget code="IG" label="Story" onClick={shareCard} disabled={!card || card.key !== cardKey} />
        <ShareTarget code="WA" label="WhatsApp" onClick={shareToWhatsapp} />
        <ShareTarget code="X" label="Post" onClick={shareToX} />
        <ShareTarget code="TG" label="Telegram" onClick={shareToTelegram} />
        <ShareTarget code="IG" label={igLabel === "Instagram" ? "Instagram" : "Copied"} onClick={shareToInstagram} />
        {canShare && <ShareTarget code="•••" label="More" onClick={nativeShare} />}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          type="button"
          onClick={toggleRepost}
          className={`tap-scale h-12 flex-1 rounded-full border text-[14px] font-semibold ${
            reposted ? "border-accent text-accent" : "border-border text-text-primary"
          }`}
        >
          ↻ {reposted ? "Reposted" : "Repost"}
          {repostCount > 0 ? ` · ${repostCount}` : ""}
        </button>
        <button
          type="button"
          onClick={copyLink}
          className="tap-scale h-12 flex-1 rounded-full bg-this text-[14px] font-semibold text-this-contrast"
        >
          {copyLabel}
        </button>
      </div>
    </Sheet>
  );
}

function ShareTarget({
  code,
  label,
  onClick,
  disabled,
}: {
  code: string;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="tap-scale flex flex-col items-center gap-1.5 disabled:opacity-40">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2 font-mono text-[12px] font-medium text-text-primary">
        {code}
      </span>
      <span className="text-[11px] text-text-secondary">{label}</span>
    </button>
  );
}
