import { clsx } from "clsx";
import { Fragment } from "react";

// "Beach *or* mountains?" - the connective (or / vs / pick one.) set in
// italic Instrument Serif, everything else in the tight sans headline.
const CONNECTIVE = /(\s(?:or|vs\.?|versus)\s|,\s*pick one\.?$)/i;

export function PollTitle({
  text,
  size = 34,
  className,
  onClick,
}: {
  text: string;
  size?: number;
  className?: string;
  onClick?: () => void;
}) {
  const parts = text.split(CONNECTIVE);
  return (
    <p
      onClick={onClick}
      className={clsx("poll-title text-text-primary", onClick && "cursor-pointer", className)}
      style={{ fontSize: size }}
    >
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <Fragment key={i}>
            {part.startsWith(",") ? ", " : " "}
            <span className="serif-or">{part.replace(/^,/, "").trim()}</span>
            {part.startsWith(",") ? "" : " "}
          </Fragment>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        )
      )}
    </p>
  );
}

// Long prompts step the headline down so they don't eat the poll.
export function pollTitleSize(text: string, base = 34) {
  const n = text.length;
  if (n <= 28) return base;
  if (n <= 48) return Math.round(base * 0.82);
  if (n <= 80) return Math.round(base * 0.68);
  return Math.round(base * 0.58);
}
