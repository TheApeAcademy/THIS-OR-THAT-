"use client";

import { useRef, useState } from "react";
import { FitImage } from "@/components/poll/FitImage";
import { clsx } from "clsx";
import { AnimatePresence, motion, useTransform } from "framer-motion";
import { VerdictBadge, type VerdictState } from "@/components/VerdictBadge";
import { Avatar } from "@/components/ui/Avatar";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { HeartIcon, ExpandIcon } from "@/components/ui/icons";
import { OptionMedia } from "@/components/OptionMedia";

export interface SquircleTileOption {
  id: string;
  label: string;
  imageUrl: string | null;
  mediaUrl?: string | null;
  mediaRemoved?: boolean;
  mediaType?: "video" | "audio" | null;
  /** Set on Duel Mode options - the debater's own point, shown on their tile. */
  statement?: string | null;
  claimant?: { username: string; avatarUrl: string | null } | null;
}

const DOUBLE_TAP_MS = 300;
const LONG_PRESS_MS = 500;
const LONG_PRESS_MOVE_TOLERANCE = 10;

export function SquircleTile({
  option,
  onTap,
  glow,
  hasVoted,
  chosen,
  pct,
  fill,
  className,
  resultTint,
  locked = false,
  verdict,
  onDoubleTap,
  onLongPress,
  onExpand,
  badgeNumber,
  radius,
  kicker,
  align = "left",
  size = "md",
  tone,
  topBar = false,
  showPick = true,
}: {
  option: SquircleTileOption;
  onTap: () => void;
  glow?: ReturnType<typeof useTransform<number, number>>;
  hasVoted: boolean;
  chosen: boolean;
  pct?: number;
  fill?: boolean;
  className?: string;
  /** Optional ring color override for the chosen tile (e.g. green/red for Play mode). */
  resultTint?: string;
  /** Disables the tile entirely (e.g. Play mode after the correct/incorrect reveal). Preference votes stay tappable - hasVoted only controls showing results. */
  locked?: boolean;
  /** "Winning"/"Tied" badge - only meaningful once results are visible (hasVoted). */
  verdict?: VerdictState;
  /**
   * Fires on a double-tap. Only wired up once this tile is both voted and
   * chosen - before that, a single tap already means "vote," so a second
   * tap can't be safely reinterpreted without delaying the vote itself.
   */
  onDoubleTap?: () => void;
  /** Fires on a ~500ms press-and-hold that doesn't turn into a drag/vote-swipe. */
  onLongPress?: () => void;
  /** Fires on a tap of the explicit expand button - the discoverable, no-wait alternative to onLongPress. */
  onExpand?: () => void;
  /** Small "1"/"2"/... label in the corner, reinforcing this is a system rather than a photo pair. */
  badgeNumber?: number;
  /** CSS border-radius; Split uses asymmetric corners (28/8/8/28). */
  radius?: string;
  /** Mono micro-label in the top corner: "THIS", "THAT", "OPTION 3". */
  kicker?: string;
  align?: "left" | "right";
  /** lg = split halves (52px %), md = grid/carousel tiles (32px %), sm = compact. */
  size?: "lg" | "md" | "sm";
  /** Fallback colour slot for text-only options (0 = this, 1 = accent, ...). */
  tone?: number;
  /** Thin result bar across the top (Feed 2a four-option grid). */
  topBar?: boolean;
  /** "✓ YOUR PICK" under the label on the chosen tile. */
  showPick?: boolean;
}) {
  const [heartBurst, setHeartBurst] = useState(0);
  const lastTapAt = useRef(0);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const longPressFired = useRef(false);

  const canDoubleTap = hasVoted && chosen && !!onDoubleTap;

  const handleClick = () => {
    if (longPressFired.current) {
      longPressFired.current = false;
      return;
    }
    if (canDoubleTap) {
      const now = Date.now();
      if (now - lastTapAt.current < DOUBLE_TAP_MS) {
        lastTapAt.current = 0;
        setHeartBurst((n) => n + 1);
        onDoubleTap?.();
        return;
      }
      lastTapAt.current = now;
    }
    onTap();
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!onLongPress) return;
    const t = e.touches[0];
    pressStart.current = { x: t.clientX, y: t.clientY };
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true;
      pressStart.current = null;
      onLongPress();
    }, LONG_PRESS_MS);
  };
  const cancelLongPress = () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current);
    longPressTimer.current = null;
    pressStart.current = null;
  };
  const handleTouchMove = (e: React.TouchEvent) => {
    const s = pressStart.current;
    if (!s) return;
    const t = e.touches[0];
    if (Math.abs(t.clientX - s.x) > LONG_PRESS_MOVE_TOLERANCE || Math.abs(t.clientY - s.y) > LONG_PRESS_MOVE_TOLERANCE) {
      cancelLongPress();
    }
  };

  const hasVisual = !!option.imageUrl || (option.mediaType === "video" && !!option.mediaUrl);
  const t = tone ?? (badgeNumber !== undefined ? badgeNumber - 1 : 0);
  const textTone = TEXT_TONES[t % TEXT_TONES.length];
  const ink = hasVisual ? "#ffffff" : textTone.ink;
  const showPct = hasVoted && pct !== undefined;
  const ring = resultTint ?? (t === 0 && !hasVisual ? "var(--accent)" : t === 0 ? "#f4f4f6" : "var(--accent)");
  const R = radius ?? (size === "sm" ? "14px" : "20px");
  const pctSize = size === "lg" ? 52 : size === "md" ? 32 : 24;
  const labelSize = size === "lg" ? 22 : size === "md" ? 16 : 14;

  return (
    <motion.div
      role="button"
      tabIndex={locked ? -1 : 0}
      aria-disabled={locked}
      aria-label={option.label}
      aria-pressed={chosen}
      onClick={locked ? undefined : handleClick}
      onKeyDown={(e) => {
        if (!locked && (e.key === "Enter" || e.key === " ")) handleClick();
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={cancelLongPress}
      whileTap={locked ? undefined : { scale: 0.97 }}
      className={clsx("relative w-full cursor-pointer select-none overflow-hidden", fill ? "h-full" : "aspect-square", className)}
      style={{ borderRadius: R, background: hasVisual ? "var(--surface-raised)" : textTone.bg }}
    >
      {option.mediaUrl && option.mediaType === "video" ? (
        <OptionMedia url={option.mediaUrl} type="video" poster={option.imageUrl} reportOptionId={option.id} />
      ) : option.mediaRemoved && !option.imageUrl ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 border border-dashed border-border bg-surface px-4 text-center">
          <span aria-hidden className="text-lg text-text-secondary">©</span>
          <span className="text-[13px] font-semibold text-text-primary">Clip removed for copyright</span>
          <span className="text-[11px] text-text-secondary">Votes on it still count.</span>
        </div>
      ) : option.imageUrl ? (
        <FitImage src={option.imageUrl} alt={option.label} sizes="(max-width: 640px) 60vw, 400px" />
      ) : null}
      {hasVisual && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              size === "lg"
                ? "linear-gradient(180deg,rgba(0,0,0,.35) 0%,transparent 22%,transparent 50%,rgba(0,0,0,.75) 100%)"
                : "linear-gradient(180deg,rgba(0,0,0,.25) 0%,transparent 30%,transparent 42%,rgba(0,0,0,.8) 100%)",
          }}
        />
      )}
      {/* Losing sides dim once you've picked, so your pick reads at a glance. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-400"
        style={{ opacity: hasVoted && !chosen ? (hasVisual ? 0.3 : 0.18) : 0 }}
      />
      {option.mediaUrl && option.mediaType === "audio" && <OptionMedia url={option.mediaUrl} type="audio" />}
      {glow && (
        <motion.div style={{ opacity: glow }} className="pointer-events-none absolute inset-0 bg-accent mix-blend-overlay" />
      )}

      {topBar && showPct && (
        <div className="pointer-events-none absolute left-3.5 right-3.5 top-3.5 h-1 rounded-sm bg-white/25">
          <motion.div
            className="h-1 rounded-sm"
            style={{ background: chosen ? "var(--accent)" : "#ffffff" }}
            initial={{ width: 0 }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </div>
      )}

      <div
        className={clsx(
          "pointer-events-none absolute inset-0 flex flex-col justify-between",
          size === "lg" ? "p-[18px]" : "p-3.5",
          align === "right" && "items-end text-right"
        )}
        style={{ color: ink }}
      >
        <span className="label-mono" style={{ opacity: kicker && !(topBar && showPct) ? 0.8 : 0 }}>
          {kicker ?? "\u00a0"}
        </span>
        <div className="min-w-0 max-w-full">
          {option.claimant && (
            <div className={clsx("mb-2 flex", align === "right" && "justify-end")}>
              <Avatar name={option.claimant.username} src={option.claimant.avatarUrl} size={32} />
            </div>
          )}
          <AnimatePresence>
            {showPct && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-1 font-semibold leading-none"
                style={{ fontSize: pctSize, letterSpacing: "-0.04em" }}
              >
                <AnimatedNumber value={pct ?? 0} />
                <span style={{ fontSize: Math.round(pctSize * 0.45) }}>%</span>
              </motion.p>
            )}
          </AnimatePresence>
          <p
            className={clsx("font-semibold leading-tight", size === "lg" ? "line-clamp-2" : "line-clamp-3")}
            style={{ fontSize: labelSize, letterSpacing: "-0.02em", textShadow: hasVisual ? "0 1px 8px rgba(0,0,0,.35)" : undefined }}
          >
            {option.claimant ? `@${option.claimant.username}` : option.label}
          </p>
          {option.statement && (
            <p className="mt-1 line-clamp-3 text-xs font-medium opacity-85">&ldquo;{option.statement}&rdquo;</p>
          )}
          {showPick && chosen && hasVoted && (
            <p className="label-mono mt-2" style={{ letterSpacing: "0.06em" }}>
              ✓ {resultTint ? "YOUR ANSWER" : "YOUR PICK"}
            </p>
          )}
        </div>
      </div>

      <AnimatePresence>
        {chosen && (
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0"
            style={{ borderRadius: R, boxShadow: `inset 0 0 0 3px ${ring}` }}
          />
        )}
      </AnimatePresence>
      {option.imageUrl && onExpand && (
        <span
          role="button"
          tabIndex={0}
          aria-label="View full screen"
          onClick={(e) => {
            e.stopPropagation();
            onExpand();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.stopPropagation();
              onExpand();
            }
          }}
          className={clsx(
            "tap-scale absolute flex h-7 w-7 items-center justify-center rounded-full bg-black/40 text-white/90 backdrop-blur-sm",
            size === "lg" ? "top-3.5" : "top-2.5",
            align === "right" ? "left-3" : "right-3"
          )}
        >
          <ExpandIcon size={13} />
        </span>
      )}
      <VerdictBadge
        state={hasVoted && !topBar ? verdict : undefined}
        className={clsx(size === "lg" ? "top-10" : topBar ? "top-6" : "top-9", align === "right" ? "right-3.5" : "left-3.5")}
      />
      <AnimatePresence>
        {heartBurst > 0 && (
          <motion.span
            key={heartBurst}
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: [0, 1, 1, 0], scale: [0.3, 1.3, 1.1, 1.1] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.7, times: [0, 0.35, 0.7, 1] }}
            onAnimationComplete={() => setHeartBurst(0)}
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-white"
          >
            <HeartIcon size={64} filled className="drop-shadow-[0_2px_10px_rgba(0,0,0,0.4)]" />
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

// Text-only fallbacks (Poll Layouts.dc.html base colours): this, that, then
// quiet surfaces so a 6-option text poll doesn't turn into a rainbow.
const TEXT_TONES: { bg: string; ink: string }[] = [
  { bg: "var(--this)", ink: "var(--this-contrast)" },
  { bg: "var(--accent)", ink: "#ffffff" },
  { bg: "var(--surface-2)", ink: "var(--text-primary)" },
  { bg: "var(--accent-soft)", ink: "var(--text-primary)" },
  { bg: "var(--border-strong)", ink: "var(--text-primary)" },
  { bg: "color-mix(in srgb, var(--accent) 22%, var(--surface-raised))", ink: "var(--text-primary)" },
  { bg: "var(--surface-raised)", ink: "var(--text-primary)" },
  { bg: "color-mix(in srgb, var(--accent) 12%, var(--surface-2))", ink: "var(--text-primary)" },
];
