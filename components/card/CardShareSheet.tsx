"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { clsx } from "clsx";
import { updateCardShareDnaAction } from "@/lib/actions/card";
import { buzz, HAPTIC } from "@/lib/haptics";
import { SPRING_SMOOTH } from "@/lib/motion";

type Format = "story" | "post" | "og";

const FORMATS: { key: Format; label: string; box: string }[] = [
  { key: "story", label: "Story 9:16", box: "aspect-[9/16] w-[82px] sm:w-[128px]" },
  { key: "post", label: "Post 4:5", box: "aspect-[4/5] w-[96px] sm:w-[152px]" },
  { key: "og", label: "Link preview", box: "aspect-[1200/630] w-[128px] sm:w-[210px]" },
];

// Card v2 · Sharing: one sheet with live previews of the three images, the
// places people actually share to, and (owner only) whether the images show
// DNA percentages. A centered modal on desktop, a bottom sheet on phones.
export function CardShareSheet({
  open,
  onClose,
  slug,
  username,
  isOwner,
  initialShareDna,
  qrDataUrl,
}: {
  open: boolean;
  onClose: () => void;
  slug: string;
  username: string;
  isOwner: boolean;
  initialShareDna: boolean;
  qrDataUrl: string | null;
}) {
  const [format, setFormat] = useState<Format>("story");
  const [shareDna, setShareDna] = useState(initialShareDna);
  const [version, setVersion] = useState(0);
  const [showQr, setShowQr] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  const link = () => `${window.location.origin}/card/${slug}`;
  const imageUrl = (f: Format) => `/card/${slug}/image/${f}?v=${version}`;
  const flash = (t: string) => {
    setNote(t);
    setTimeout(() => setNote(null), 2200);
  };
  const text = isOwner ? "My taste, on one card. How do you compare?" : `@${username}'s taste card on This or That`;

  const toggleDna = () => {
    const next = !shareDna;
    setShareDna(next);
    updateCardShareDnaAction(next)
      .then(() => setVersion((v) => v + 1))
      .catch(() => setShareDna(!next));
  };

  const download = () => {
    const a = document.createElement("a");
    a.href = `${imageUrl(format)}&download=1`;
    a.download = `${username}-card-${format}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  // Stories can't be posted to from a link: hand the image to the phone's
  // share menu (Instagram, Snapchat, WhatsApp Status); otherwise download it.
  const shareStory = async () => {
    setBusy(true);
    try {
      const blob = await (await fetch(imageUrl("story"))).blob();
      const file = new File([blob], `${username}-card.jpg`, { type: blob.type || "image/jpeg" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, url: link() });
      } else {
        setFormat("story");
        const a = document.createElement("a");
        a.href = `${imageUrl("story")}&download=1`;
        a.download = `${username}-card-story.jpg`;
        a.click();
        flash("Saved. Add it to your story from your photos.");
      }
    } catch {
      // the person closed the share menu
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(link());
    buzz(HAPTIC.confirm);
    flash("Link copied");
  };

  const targets: { key: string; label: string; glyph: string; bg: string; onClick: () => void }[] = [
    { key: "story", label: "Story", glyph: "IG", bg: "linear-gradient(135deg,#f58529,#dd2a7b 50%,#8134af)", onClick: shareStory },
    { key: "wa", label: "WhatsApp", glyph: "W", bg: "#1faa59", onClick: () => window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${link()}`)}`, "_blank", "noopener") },
    { key: "x", label: "X", glyph: "𝕏", bg: "#2a2a2e", onClick: () => window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link())}`, "_blank", "noopener") },
    { key: "dl", label: "Download", glyph: "↓", bg: "#3a3a42", onClick: download },
    { key: "copy", label: "Copy link", glyph: "⧉", bg: "var(--accent)", onClick: copy },
    ...(qrDataUrl ? [{ key: "qr", label: "QR code", glyph: "▦", bg: "#3a3a42", onClick: () => setShowQr((v) => !v) }] : []),
  ];

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet"
          className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Share card"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={SPRING_SMOOTH}
            className="max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] border border-border bg-surface p-5 pb-[calc(var(--safe-bottom)+20px)] sm:max-w-[680px] sm:rounded-[28px] sm:p-7"
          >
            <div className="flex items-center justify-between">
              <p className="text-[22px] font-semibold tracking-tight text-text-primary">{isOwner ? "Share your card" : "Share this card"}</p>
              <button type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 items-center justify-center rounded-full text-[18px] text-text-muted hover:bg-surface-2">
                ✕
              </button>
            </div>

            <div className="mt-5 flex items-end justify-center gap-2.5 sm:gap-5">
              {FORMATS.map((f) => (
                <button key={f.key} type="button" onClick={() => setFormat(f.key)} className="flex flex-col items-center gap-2">
                  <span
                    className={clsx(
                      "block overflow-hidden rounded-[14px] bg-surface-2 transition-shadow",
                      f.box,
                      format === f.key ? "ring-2 ring-accent" : "ring-1 ring-border"
                    )}
                  >
                    <img src={imageUrl(f.key)} alt={`${f.label} preview`} className="h-full w-full object-cover" loading="lazy" />
                  </span>
                  <span className={clsx("text-[12px] font-semibold", format === f.key ? "text-text-primary" : "text-text-secondary")}>{f.label}</span>
                </button>
              ))}
            </div>

            <div className="mt-6 grid grid-cols-3 gap-y-4 sm:grid-cols-6">
              {targets.map((t) => (
                <button key={t.key} type="button" onClick={t.onClick} disabled={busy && t.key === "story"} className="tap-scale flex flex-col items-center gap-1.5 text-[12px] text-text-secondary disabled:opacity-60">
                  <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full text-[17px] font-bold text-white" style={{ background: t.bg }}>
                    {t.glyph}
                  </span>
                  {t.label}
                </button>
              ))}
            </div>

            <AnimatePresence initial={false}>
              {showQr && qrDataUrl && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-5 flex items-center gap-4 rounded-2xl bg-surface-2 p-4">
                    <span className="rounded-xl bg-white p-2">
                      <img src={qrDataUrl} alt="QR code to this card" width={120} height={120} />
                    </span>
                    <p className="text-[14px] text-text-secondary">Point a camera at this to open the card. Handy in person.</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {isOwner && (
              <button type="button" role="switch" aria-checked={shareDna} onClick={toggleDna} className="mt-5 flex w-full items-center gap-3 text-left text-[13px] text-text-secondary">
                <span className={clsx("relative h-[22px] w-[38px] shrink-0 rounded-full transition-colors", shareDna ? "bg-accent" : "bg-surface-raised")}>
                  <span className={clsx("absolute top-[3px] h-4 w-4 rounded-full bg-white transition-all", shareDna ? "left-[19px]" : "left-[3px]")} />
                </span>
                Show my DNA percentages on shared images
              </button>
            )}

            <p aria-live="polite" className="mt-3 h-4 text-center text-[12px] font-semibold text-success">
              {note}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
