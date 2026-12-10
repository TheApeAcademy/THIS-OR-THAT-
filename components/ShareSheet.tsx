"use client";

import { track } from "@/lib/analytics";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Sheet } from "@/components/ui/Sheet";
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
  const cardKey = `${comparisonId}:${pick ?? ""}`;
  useEffect(() => {
    if (!open || card?.key === cardKey) return;
    let cancelled = false;
    const src = `/d/${comparisonId}/card${pick ? `?pick=${pick}` : ""}`;
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((blob) => {
        if (cancelled) return;
        const file = new File([blob], "this-or-that.png", { type: "image/png" });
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
  }, [open, cardKey, comparisonId, pick, card?.key]);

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
    a.download = "this-or-that.png";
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
      <div className="space-y-1 pb-2">
        <button
          type="button"
          onClick={toggleRepost}
          className="tap-scale flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
          style={reposted ? { backgroundColor: "var(--accent-soft)" } : undefined}
        >
          <motion.span
            key={reposted ? "on" : "off"}
            initial={{ scale: 0.6, rotate: reposted ? -20 : 0 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 500, damping: 20 }}
            className="text-2xl"
          >
            🔁
          </motion.span>
          <div className="min-w-0 flex-1">
            <p className={reposted ? "font-semibold text-accent" : "font-semibold text-text-primary"}>
              {reposted ? "Reposted" : "Repost"}
            </p>
            <p className="text-xs text-text-secondary">Share this to your followers&apos; feed</p>
          </div>
          {repostCount > 0 && <span className="text-sm font-semibold text-text-secondary">{repostCount}</span>}
        </button>

        <div className="flex items-center gap-3 rounded-xl px-3 py-3">
          <button
            type="button"
            onClick={shareCard}
            disabled={!card || card.key !== cardKey}
            className="tap-scale flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60"
          >
            <span className="relative flex h-16 w-9 shrink-0 items-center justify-center overflow-hidden rounded-md bg-surface-raised">
              {card ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={card.preview} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-lg">{cardError ? "⚠️" : "🖼️"}</span>
              )}
            </span>
            <span className="min-w-0">
              <span className="block font-semibold text-text-primary">{cardLabel ?? "Post as story card"}</span>
              <span className="block text-xs text-text-secondary">
                {cardError
                  ? "Couldn't make the card - try again"
                  : card && card.key === cardKey
                    ? "WhatsApp Status, Snapchat, IG Stories"
                    : "Making your card…"}
              </span>
            </span>
          </button>
          {pickOptionId && (
            <button
              type="button"
              onClick={() => setShowPick((v) => !v)}
              aria-pressed={showPick}
              className="tap-scale shrink-0 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold"
              style={showPick ? { backgroundColor: "var(--accent-soft)", color: "var(--accent)" } : undefined}
            >
              {showPick ? "✓ My pick" : "My pick"}
            </button>
          )}
        </div>

        {canShare && (
          <button
            type="button"
            onClick={nativeShare}
            className="tap-scale flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
          >
            <span className="text-2xl">📤</span>
            <p className="font-semibold text-text-primary">Share via…</p>
          </button>
        )}

        <button
          type="button"
          onClick={shareToWhatsapp}
          className="tap-scale flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
        >
          <span className="text-2xl">💬</span>
          <p className="font-semibold text-text-primary">WhatsApp</p>
        </button>

        <button
          type="button"
          onClick={shareToTelegram}
          className="tap-scale flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
        >
          <span className="text-2xl">✈️</span>
          <p className="font-semibold text-text-primary">Telegram</p>
        </button>

        <button
          type="button"
          onClick={shareToX}
          className="tap-scale flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
        >
          <span className="text-2xl">𝕏</span>
          <p className="font-semibold text-text-primary">X</p>
        </button>

        <button
          type="button"
          onClick={shareToInstagram}
          className="tap-scale flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
        >
          <span className="text-2xl">📸</span>
          <p className="font-semibold text-text-primary">{igLabel}</p>
        </button>

        <button
          type="button"
          onClick={copyLink}
          className="tap-scale flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left"
        >
          <span className="text-2xl">🔗</span>
          <p className="font-semibold text-text-primary">{copyLabel}</p>
        </button>
      </div>
    </Sheet>
  );
}
