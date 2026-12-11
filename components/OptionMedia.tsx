"use client";

import { useEffect, useRef, useState } from "react";
import { ReportCopyrightSheet } from "@/components/ReportCopyrightSheet";

/**
 * Video/audio for an option tile. Videos autoplay muted and loop while on
 * screen (TikTok-style preview); tapping the speaker toggles sound. Audio
 * clips render a play button over whatever the tile already shows. Every
 * control stops propagation so it never counts as a vote.
 */
export function OptionMedia({
  url,
  type,
  poster,
  reportOptionId,
}: {
  url: string;
  type: "video" | "audio";
  poster?: string | null;
  /** Option id: adds a ••• › Report copyright menu on video clips. */
  reportOptionId?: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  // Only play while visible - saves battery/data in a long feed.
  useEffect(() => {
    const el = type === "video" ? videoRef.current : null;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.5 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [type]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) el.pause();
    });
    io.observe(el.parentElement ?? el);
    return () => io.disconnect();
  }, []);

  const stop = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };

  if (type === "video") {
    return (
      <>
        <video
          ref={videoRef}
          src={url}
          poster={poster ?? undefined}
          muted={muted}
          loop
          playsInline
          preload="metadata"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <button
          type="button"
          aria-label={muted ? "Unmute" : "Mute"}
          onClick={(e) => {
            stop(e);
            setMuted((m) => !m);
          }}
          onTouchStart={(e) => e.stopPropagation()}
          className="tap-scale absolute right-2.5 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-xs text-white backdrop-blur-sm"
        >
          {muted ? "🔇" : "🔊"}
        </button>
        {reportOptionId && (
          <>
            <button
              type="button"
              aria-label="Report copyright on this clip"
              title="Report copyright"
              onClick={(e) => {
                stop(e);
                setReportOpen(true);
              }}
              onTouchStart={(e) => e.stopPropagation()}
              className="tap-scale absolute right-11 top-2.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/50 text-[11px] text-white backdrop-blur-sm"
            >
              •••
            </button>
            <ReportCopyrightSheet optionId={reportOptionId} open={reportOpen} onClose={() => setReportOpen(false)} />
          </>
        )}
      </>
    );
  }

  return (
    <>
      <audio
        ref={audioRef}
        src={url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        aria-label={playing ? "Pause clip" : "Play clip"}
        onClick={(e) => {
          stop(e);
          const el = audioRef.current;
          if (!el) return;
          if (el.paused) el.play().catch(() => {});
          else el.pause();
        }}
        onTouchStart={(e) => e.stopPropagation()}
        className="tap-scale absolute right-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm"
      >
        {playing ? (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <rect x="6" y="5" width="4" height="14" rx="1" />
            <rect x="14" y="5" width="4" height="14" rx="1" />
          </svg>
        ) : (
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
            <path d="M8 5v14l11-7z" />
          </svg>
        )}
      </button>
      {playing && (
        <span className="pointer-events-none absolute left-2.5 top-2.5 z-10 flex h-5 items-end gap-0.5 rounded-full bg-black/45 px-1.5 py-1">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="w-0.5 animate-pulse rounded-full bg-white"
              style={{ height: `${6 + i * 3}px`, animationDelay: `${i * 120}ms` }}
            />
          ))}
        </span>
      )}
    </>
  );
}
