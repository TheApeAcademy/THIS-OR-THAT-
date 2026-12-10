import { clsx } from "clsx";

// "Tipped split" mark (Logo.dc.html): two half-discs, the right one nudged
// down - a this and a that, not quite level. Uses --this / --accent so it
// flips cleanly between the dark and light themes.
export function LogoMark({ size = 26, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" fill="none" aria-hidden className={className}>
      <path d="M45 8a40 40 0 0 0 0 80Z" fill="var(--this)" />
      <path d="M55 14a40 40 0 0 1 0 80Z" fill="var(--accent)" />
    </svg>
  );
}

// Lowercase wordmark: Bricolage Grotesque 800, "or" in accent.
export function Wordmark({ size = 21, className }: { size?: number; className?: string }) {
  return (
    <span
      className={clsx("font-display-tight whitespace-nowrap leading-none text-text-primary", className)}
      style={{ fontSize: size }}
    >
      this <span className="text-accent">or</span> that
    </span>
  );
}

export function Logo({ size = 26, wordmark = true }: { size?: number; wordmark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={size} />
      {wordmark && <Wordmark size={Math.round(size * 0.8)} />}
    </span>
  );
}
