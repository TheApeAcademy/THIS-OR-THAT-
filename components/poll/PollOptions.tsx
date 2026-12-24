"use client";

import { shapeOf, useImageRatios, useIsDesktop } from "@/lib/imageRatio";
import { useRef, useState } from "react";
import Image from "next/image";
import { clsx } from "clsx";
import { motion, type MotionValue } from "framer-motion";
import { SquircleTile } from "@/components/SquircleTile";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import type { VerdictState } from "@/components/VerdictBadge";
import type { FeedOptionData, PollLayout } from "@/lib/feedComparisons";
import type { PostType, TypeMeta } from "@/lib/debateType";
import { ScalePoll } from "@/components/poll/ScalePoll";
import { TierListPoll } from "@/components/poll/TierListPoll";

export type ResolvedLayout = "split" | "grid" | "mosaic" | "carousel" | "bars";

// Poll Layouts.dc.html rules: auto = split for 2, grid for 3-4, carousel
// for 5+. Overrides are honoured only where they make sense - grid up to
// 6, mosaic 3-6 and only when every option has a photo, carousel from 3.
export function resolveLayout(layout: PollLayout, options: { imageUrl: string | null; mediaType?: string | null }[]): ResolvedLayout {
  const n = options.length;
  // Text-only polls (no photo, video or sound on any side) read best as
  // bars - big empty tiles with a word in the corner waste the screen.
  const textOnly = options.every((o) => !o.imageUrl && !o.mediaType);
  const auto: ResolvedLayout = textOnly ? "bars" : n === 2 ? "split" : n <= 4 ? "grid" : "carousel";
  switch (layout) {
    case "bars":
      return "bars";
    case "grid":
      return n === 2 ? "split" : n <= 6 ? "grid" : auto;
    case "mosaic":
      return n >= 3 && n <= 6 && options.every((o) => o.imageUrl || o.mediaType === "video") ? "mosaic" : auto;
    case "carousel":
      return n >= 3 ? "carousel" : auto;
    default:
      return auto;
  }
}

export const POLL_HEIGHT = "clamp(280px, 52dvh, 460px)";

type Props = {
  options: FeedOptionData[];
  layout: PollLayout;
  hasVoted: boolean;
  votedOptionId: string | null;
  pctFor: (o: FeedOptionData) => number;
  verdictFor?: (o: FeedOptionData) => VerdictState;
  onVote: (optionId: string) => void;
  onDoubleTap?: () => void;
  onZoom?: (url: string) => void;
  /** Split only: swipe-to-vote motion values from the parent's pan handler. */
  swipe?: { x: MotionValue<number>; rotate: MotionValue<number>; leftGlow: MotionValue<number>; rightGlow: MotionValue<number> };
  height?: string;
  locked?: boolean;
  resultTint?: (optionId: string) => string | undefined;
  className?: string;
  /** Debate type: Yes/No always splits, Scale draws a 5-point row. */
  postType?: PostType;
  typeMeta?: TypeMeta;
  /** Needed by types that save more than a single pick (tier lists). */
  comparisonId?: string;
  /** Split only: corner kickers (default THIS / THAT). */
  kickers?: [string, string];
};

export function PollOptions(props: Props) {
  if (props.postType === "scale" && props.options.length === 5) return <ScalePoll {...props} />;
  if (props.postType === "tier_list") return <TierListPoll {...props} />;
  if (props.postType === "yes_no" && props.options.length === 2) {
    const k: [string, string] = props.typeMeta?.variant === "have_you_ever" ? ["GUILTY", "NEVER"] : ["YES", "NO"];
    return <SplitPoll {...props} kickers={k} />;
  }
  if (props.postType === "bracket" && props.options.length === 2) {
    const seeds = props.typeMeta?.seeds ?? [];
    const k: [string, string] = seeds.length === 2 ? [`SEED ${seeds[0]}`, `SEED ${seeds[1]}`] : ["THIS", "THAT"];
    return <SplitPoll {...props} kickers={k} />;
  }
  const resolved = resolveLayout(props.layout, props.options);
  if (resolved === "split") return <SplitPoll {...props} />;
  if (resolved === "carousel") return <CarouselPoll {...props} />;
  if (resolved === "bars") return <BarsPoll {...props} />;
  return <GridPoll {...props} mosaic={resolved === "mosaic"} />;
}

function tileProps(p: Props, o: FeedOptionData) {
  return {
    option: o,
    onTap: () => p.onVote(o.id),
    hasVoted: p.hasVoted,
    chosen: p.votedOptionId === o.id,
    pct: p.pctFor(o),
    verdict: p.verdictFor?.(o),
    onDoubleTap: p.onDoubleTap,
    onLongPress: o.imageUrl && p.onZoom ? () => p.onZoom!(o.imageUrl!) : undefined,
    onExpand: o.imageUrl && p.onZoom ? () => p.onZoom!(o.imageUrl!) : undefined,
    locked: p.locked,
    resultTint: p.resultTint?.(o.id),
  };
}

// Feed 2a: two equal halves with tipped corners.
function SplitPoll(p: Props) {
  const [a, b] = p.options;
  const desktop = useIsDesktop();
  const [ra, rb] = useImageRatios([a.imageUrl, b.imageUrl]);
  const both = !!(a.imageUrl && b.imageUrl);
  // Phone: two photos side by side are tall slivers, so stack them (each half
  // is then roughly landscape); side by side again from md up.
  // Desktop v2: the pair's shapes pick the layout. Two landscapes stack at
  // their own ratio; two portraits sit side by side at 4:5; one of each gets
  // equal frames. FitImage shows any photo whole when a frame doesn't suit it.
  let stacked = both;
  let box: { height?: string | number; aspectRatio?: string } = { height: p.height ?? POLL_HEIGHT };
  if (desktop && both && !p.height) {
    const sa = shapeOf(ra);
    const sb = shapeOf(rb);
    if (sa === "landscape" && sb === "landscape" && ra && rb) {
      // Stacked, full column width, each at the pair's ratio (4:3 to 16:9).
      const r = Math.min(Math.max((ra + rb) / 2, 4 / 3), 16 / 9);
      box = { aspectRatio: `${r.toFixed(3)} / 2` };
    } else {
      stacked = false;
      // Two portraits: 4:5 halves. Otherwise equal frames a little taller than square.
      box = { aspectRatio: sa === "portrait" && sb === "portrait" ? "8 / 5" : "12 / 7" };
    }
  }
  const deskStack = desktop && stacked;
  return (
    <motion.div
      style={p.swipe ? { x: p.swipe.x, rotate: p.swipe.rotate, ...box } : box}
      className={clsx(
        "relative flex shrink-0 gap-1",
        deskStack
          ? "flex-col [--ra:28px_28px_8px_8px] [--rb:8px_8px_28px_28px]"
          : stacked
            ? "flex-col [--ra:28px_28px_8px_8px] [--rb:8px_8px_28px_28px] md:flex-row md:[--ra:28px_8px_8px_28px] md:[--rb:8px_28px_28px_8px]"
            : "[--ra:28px_8px_8px_28px] [--rb:8px_28px_28px_8px]",
        p.className
      )}
    >
      <div className="relative min-h-0 min-w-0 flex-1">
        <SquircleTile
          {...tileProps(p, a)}
          glow={p.swipe?.leftGlow}
          fill
          size="lg"
          radius="var(--ra)"
          kicker={p.kickers?.[0] ?? "THIS"}
          tone={0}
        />
      </div>
      <div className="relative min-h-0 min-w-0 flex-1">
        <SquircleTile
          {...tileProps(p, b)}
          glow={p.swipe?.rightGlow}
          fill
          size="lg"
          radius="var(--rb)"
          kicker={p.kickers?.[1] ?? "THAT"}
          align="right"
          tone={1}
        />
      </div>
      {!p.hasVoted && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-1/2 flex h-[54px] w-[54px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-background text-text-primary"
          style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 26, lineHeight: 1 }}
        >
          or
        </span>
      )}
    </motion.div>
  );
}

function gridSpan(n: number, i: number, mosaic: boolean): string | undefined {
  if (n === 3 && i === 0) return "row-span-2";
  if (n === 5 && i === 0) return "col-span-2";
  if (!mosaic) return undefined;
  if (n === 4 && i === 0) return "row-span-2";
  if (n === 4 && i === 3) return "col-span-2";
  if (n === 6 && (i === 0 || i === 5)) return "col-span-2";
  return undefined;
}

function GridPoll(p: Props & { mosaic: boolean }) {
  const n = p.options.length;
  const desktop = useIsDesktop();
  const ratios = useImageRatios(p.options.map((o) => o.imageUrl));
  // Desktop v2: every tile one frame; rows sized for the set's most common
  // shape, so a set of portraits isn't squashed into landscape slots.
  let height: string | number = p.height ?? POLL_HEIGHT;
  if (desktop && !p.height) {
    let cells = n;
    p.options.forEach((_, i) => {
      const span = gridSpan(n, i, p.mosaic);
      if (span) cells += 1;
    });
    const rows = Math.ceil(cells / 2);
    const known = ratios.filter((r): r is number => r !== undefined);
    const portraits = known.filter((r) => shapeOf(r) === "portrait").length;
    const rowH = known.length && portraits > known.length / 2 ? 380 : 240;
    height = Math.min(rows * rowH + (rows - 1) * 4, 820);
  }
  return (
    <div
      className={clsx("grid shrink-0 grid-cols-2 gap-1 overflow-hidden rounded-[28px]", p.className)}
      style={{ height, gridAutoRows: "minmax(0, 1fr)" }}
    >
      {p.options.map((o, i) => (
        <SquircleTile
          key={o.id}
          {...tileProps(p, o)}
          fill
          size={n > 4 ? "sm" : "md"}
          radius="8px"
          tone={i}
          topBar
          kicker={o.imageUrl ? undefined : `OPTION ${i + 1}`}
          className={gridSpan(n, i, p.mosaic)}
        />
      ))}
    </div>
  );
}

// Next option bleeds in from the right; swipe or tap the arrow.
function CarouselPoll(p: Props) {
  const n = p.options.length;
  const scroller = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);

  const go = (to: number) => {
    const el = scroller.current;
    if (!el) return;
    const tile = el.children[0] as HTMLElement | undefined;
    const step = tile ? tile.offsetWidth + 8 : el.clientWidth * 0.8;
    el.scrollTo({ left: Math.max(0, Math.min(n - 1, to)) * step, behavior: "smooth" });
  };

  return (
    <div className={clsx("shrink-0", p.className)}>
      <div className="relative -mx-4" style={{ height: p.height ?? POLL_HEIGHT }}>
        <div
          ref={scroller}
          className="flex h-full gap-2 overflow-x-auto px-3"
          style={{ scrollSnapType: "x mandatory", touchAction: "pan-x pan-y", overscrollBehaviorX: "contain" }}
          onScroll={(e) => {
            const el = e.currentTarget;
            const tile = el.children[0] as HTMLElement | undefined;
            const step = tile ? tile.offsetWidth + 8 : 1;
            setIdx(Math.round(el.scrollLeft / step));
          }}
        >
          {p.options.map((o, i) => (
            <div key={o.id} className="h-full shrink-0 basis-[78%]" style={{ scrollSnapAlign: "start", scrollMarginLeft: 12 }}>
              <SquircleTile {...tileProps(p, o)} fill size="md" radius="28px" tone={i} kicker={`OPTION ${i + 1}`} />
            </div>
          ))}
          <div className="w-1 shrink-0" aria-hidden />
        </div>
        {idx > 0 && (
          <button
            type="button"
            aria-label="Previous option"
            onClick={() => go(idx - 1)}
            className="tap-scale absolute left-5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-md"
          >
            ←
          </button>
        )}
        {idx < n - 1 && (
          <button
            type="button"
            aria-label="Next option"
            onClick={() => go(idx + 1)}
            className="tap-scale absolute right-3.5 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[#f4f4f6] text-lg font-semibold text-[#0b0b0d] shadow-[0_8px_20px_rgba(0,0,0,.5)]"
          >
            →
          </button>
        )}
      </div>
      <div className="flex items-center gap-2.5 px-1 pt-3.5">
        <div className="flex gap-[5px]">
          {p.options.map((o, i) => (
            <span
              key={o.id}
              className="h-1.5 rounded-[3px] transition-all duration-300"
              style={{ width: i === idx ? 18 : 6, background: i === idx ? "var(--text-primary)" : "color-mix(in srgb, var(--text-primary) 30%, transparent)" }}
            />
          ))}
        </div>
        <span className="ml-auto font-mono text-xs font-medium text-text-secondary">
          {Math.min(idx + 1, n)} / {n}
        </span>
      </div>
    </div>
  );
}

// Text list that fills as results come in.
function BarsPoll(p: Props) {
  const leaderPct = Math.max(...p.options.map((o) => p.pctFor(o)));
  return (
    <div className={clsx("flex shrink-0 flex-col gap-1.5", p.className)} style={{ maxHeight: p.height ?? POLL_HEIGHT }}>
      {p.options.map((o) => {
        const pct = p.pctFor(o);
        const chosen = p.votedOptionId === o.id;
        const leading = p.hasVoted && pct === leaderPct && pct > 0;
        const tint = p.resultTint?.(o.id);
        // The blue bar only reaches the figures at the right edge when it's nearly full.
        const endText = p.hasVoted && (leading || chosen) && pct > 85 ? "text-white" : "text-text-primary";
        return (
          <motion.button
            key={o.id}
            type="button"
            disabled={p.locked}
            whileTap={p.locked ? undefined : { scale: 0.98 }}
            onClick={() => p.onVote(o.id)}
            aria-pressed={chosen}
            className="relative flex min-h-[60px] flex-1 items-center gap-3 overflow-hidden rounded-2xl border border-border bg-surface-raised px-4 text-left"
            style={chosen ? { boxShadow: `inset 0 0 0 2px ${tint ?? "var(--accent)"}` } : undefined}
          >
            <motion.div
              aria-hidden
              className="absolute inset-y-0 left-0"
              initial={false}
              animate={{ width: p.hasVoted ? `${pct}%` : "0%" }}
              transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
              style={{ background: leading || chosen ? "var(--accent-fill)" : "var(--surface-2)" }}
            />
            {o.imageUrl && (
              <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-[10px]">
                <Image src={o.imageUrl} alt="" fill sizes="36px" className="object-cover" />
              </span>
            )}
            <span
              className={clsx(
                "relative min-w-0 flex-1 truncate text-[17px] font-semibold",
                (leading || chosen) && pct > 55 ? "text-white" : "text-text-primary"
              )}
            >
              {o.label}
            </span>
            {chosen && <span className={clsx("relative font-mono text-[11px]", endText)}>✓</span>}
            {p.hasVoted && (
              <span className={clsx("relative font-mono text-sm font-semibold", endText)}>
                <AnimatedNumber value={pct} />%
              </span>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
