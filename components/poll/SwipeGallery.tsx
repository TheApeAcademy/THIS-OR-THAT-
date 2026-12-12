"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { AnimatePresence, motion } from "framer-motion";

export interface GalleryOption {
  id: string;
  label: string;
  imageUrl: string | null;
}

// Full-screen swipe through every photo option: the outfit poll someone
// tapped on a story. Native scroll-snap so it follows the finger on every
// phone; arrows and keys on desktop. The CTA picks what you're looking at.
export function SwipeGallery({
  open,
  options,
  heading,
  startIndex = 0,
  pickedId,
  ctaLabel = (o) => `Pick ${o.label}`,
  onPick,
  onClose,
}: {
  open: boolean;
  options: GalleryOption[];
  heading: string;
  startIndex?: number;
  pickedId?: string | null;
  ctaLabel?: (o: GalleryOption) => string;
  onPick: (optionId: string) => void;
  onClose: () => void;
}) {
  const photos = options.filter((o) => !!o.imageUrl);
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const el = track.current;
    const i = Math.min(Math.max(startIndex, 0), photos.length - 1);
    // Jump (no animation) to the tile they opened from.
    if (el) el.scrollLeft = i * el.clientWidth;
    const t = setTimeout(() => setIndex(i), 0);
    return () => clearTimeout(t);
  }, [open, startIndex, photos.length]);

  const go = (i: number) => {
    const el = track.current;
    if (!el) return;
    const clamped = Math.min(Math.max(i, 0), photos.length - 1);
    el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") go(index + 1);
      if (e.key === "ArrowLeft") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  });

  const current = photos[index];

  return (
    <AnimatePresence>
      {open && photos.length > 0 && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={heading}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex flex-col bg-black text-white"
          style={{ paddingTop: "var(--safe-top)", paddingBottom: "calc(var(--safe-bottom) + 16px)" }}
        >
          <div className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-3">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="tap-scale flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </button>
            <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{heading}</p>
            <span className="shrink-0 font-mono text-[12px] tracking-[0.08em] text-white/60">
              {index + 1} / {photos.length}
            </span>
          </div>

          {/* Progress segments, story-style. */}
          <div className="flex shrink-0 gap-1 px-4 pb-3">
            {photos.map((o, i) => (
              <button
                key={o.id}
                type="button"
                aria-label={`Show ${o.label}`}
                onClick={() => go(i)}
                className={`h-[3px] flex-1 rounded-full transition-colors ${i === index ? "bg-white" : "bg-white/25"}`}
              />
            ))}
          </div>

          <div className="relative min-h-0 flex-1">
            <div
              ref={track}
              onScroll={(e) => {
                const el = e.currentTarget;
                const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth));
                if (i !== index) setIndex(i);
              }}
              className="no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
            >
              {photos.map((o, i) => (
                <div key={o.id} className="relative h-full w-full shrink-0 snap-center px-3">
                  <div className="relative h-full w-full overflow-hidden rounded-[22px] bg-white/5">
                    <Image
                      src={o.imageUrl!}
                      alt={o.label}
                      fill
                      sizes="100vw"
                      priority={Math.abs(i - startIndex) <= 1}
                      className="object-contain"
                    />
                    {pickedId === o.id && (
                      <span className="absolute right-3 top-3 rounded-full bg-accent-fill px-2.5 py-1 font-mono text-[11px] tracking-[0.08em] text-white">
                        YOUR PICK
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {index > 0 && (
              <button
                type="button"
                aria-label="Previous"
                onClick={() => go(index - 1)}
                className="tap-scale absolute left-5 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 backdrop-blur md:flex"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="m15 6-6 6 6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            {index < photos.length - 1 && (
              <button
                type="button"
                aria-label="Next"
                onClick={() => go(index + 1)}
                className="tap-scale absolute right-5 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 backdrop-blur md:flex"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="m9 6 6 6-6 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
          </div>

          {current && (
            <div className="mx-auto w-full max-w-md shrink-0 px-4 pt-4">
              <p className="mb-3 text-center">
                <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-white/55">Option {index + 1}</span>
                <span className="mt-0.5 block truncate text-[20px] font-semibold tracking-[-0.02em]">{current.label}</span>
              </p>
              <button
                type="button"
                onClick={() => onPick(current.id)}
                className="tap-scale h-12 w-full truncate rounded-full bg-accent-fill px-5 text-[15px] font-semibold text-white"
              >
                {ctaLabel(current)}
              </button>
              {index < photos.length - 1 && (
                <p className="mt-2.5 text-center text-[12px] text-white/50">Swipe for the next one →</p>
              )}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
