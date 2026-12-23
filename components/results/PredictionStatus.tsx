"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { settlePredictionAction, reportPredictionAction } from "@/lib/actions/predictions";
import { formatTimeLeft, isExpired } from "@/lib/countdown";
import type { PredictionState } from "@/lib/debateType";

// The prediction strip (Debate Types, section 05): counts down to lock,
// then waits for the creator, then shows what happened. The creator settles
// it right here once picks lock.
export function PredictionStatus({
  comparisonId,
  expiresAt,
  prediction,
  options,
  votedOptionId,
  isOwner,
  className,
}: {
  comparisonId: string;
  expiresAt: string | null;
  prediction: PredictionState;
  options: { id: string; label: string; voteCount: number }[];
  votedOptionId: string | null;
  isOwner: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [choice, setChoice] = useState<string | "void" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [reported, setReported] = useState(false);
  const [pending, startTransition] = useTransition();
  const locked = isExpired(expiresAt);
  const total = options.reduce((s, o) => s + o.voteCount, 0);
  const pct = (id: string | null) => {
    const o = options.find((x) => x.id === id);
    return o && total ? Math.round((o.voteCount / total) * 100) : 0;
  };
  const kicker = "font-mono text-[11px] font-medium uppercase tracking-[0.12em]";
  const match = prediction.match;
  const score = match && match.homeScore !== null && match.awayScore !== null ? `${match.homeScore} - ${match.awayScore}` : null;

  if (!locked) {
    return (
      <div className={clsx("flex items-center gap-2.5", className)}>
        <span className={clsx(kicker, "rounded-full bg-accent-fill px-2.5 py-1 text-white")}>
          Locks in {(expiresAt && formatTimeLeft(expiresAt)?.replace(/ left$/, "")) || "soon"}
        </span>
        <span className="text-[13px] text-text-secondary">
          {match ? "Settles itself at full time" : "Call it before it happens."}
        </span>
        <Link href="/predictions" className="ml-auto shrink-0 text-[12px] font-medium text-text-muted">
          Leaderboard →
        </Link>
      </div>
    );
  }

  if (prediction.void) {
    return (
      <div className={clsx("rounded-[18px] bg-surface-raised px-4 py-3", className)}>
        <p className={clsx(kicker, "text-text-muted")}>Voided</p>
        <p className="mt-1 text-[14px] text-text-secondary">It didn&apos;t happen, so nobody wins or loses points.</p>
      </div>
    );
  }

  if (prediction.settledAt && prediction.resultOptionId) {
    const result = options.find((o) => o.id === prediction.resultOptionId);
    const resultPct = pct(prediction.resultOptionId);
    const upset = total >= 10 && resultPct < 30;
    const mine = votedOptionId ? votedOptionId === prediction.resultOptionId : null;
    // eslint-disable-next-line react-hooks/purity -- display-only window check
    const canReport = !isOwner && !!votedOptionId && Date.now() - new Date(prediction.settledAt).getTime() < 48 * 3600_000;
    return (
      <div className={clsx("rounded-[18px] bg-surface-raised px-4 py-3", className)}>
        <div className="flex items-center gap-2">
          <span className={clsx(kicker, "rounded-full bg-success/15 px-2.5 py-1 text-success")}>✓ Result</span>
          <span className="truncate text-[15px] font-semibold text-text-primary">{result?.label}</span>
          {upset && <span className={clsx(kicker, "ml-auto rounded-full bg-danger/15 px-2.5 py-1 text-danger")}>Upset</span>}
        </div>
        <p className="mt-1.5 text-[13px] text-text-secondary">
          {upset ? `Only ${resultPct}% saw this coming.` : `${resultPct}% called it.`}
          {match && score && <span className="mr-1">Full time {score}.</span>}
          {mine === true && <b className="ml-1 font-semibold text-success">You called it.</b>}
          {mine === false && <span className="ml-1">Your streak resets.</span>}
        </p>
        {canReport && (
          <button
            type="button"
            disabled={reported || pending}
            onClick={() =>
              startTransition(async () => {
                const r = await reportPredictionAction(comparisonId);
                setReported(true);
                setMsg(r.error ?? "Thanks. We'll take a look.");
              })
            }
            className="mt-2 text-[12px] font-medium text-text-muted underline-offset-2 hover:underline disabled:opacity-60"
          >
            {reported ? "Reported" : "Report wrong result"}
          </button>
        )}
        {msg && <p className="mt-1 text-[12px] text-text-secondary">{msg}</p>}
      </div>
    );
  }

  // A match prediction settles itself from the score feed. The creator only
  // steps in if there's still no result a day after kickoff.
  const feedHasTime =
    // eslint-disable-next-line react-hooks/purity -- display-only window check
    !!match && !!expiresAt && Date.now() - new Date(expiresAt).getTime() < 24 * 3600_000;
  if (match && (!isOwner || feedHasTime)) {
    return (
      <div className={clsx("rounded-[18px] bg-surface-raised px-4 py-3", className)}>
        <p className={clsx(kicker, match.status === "live" ? "text-danger" : "text-text-muted")}>
          {match.status === "live" ? `● Live${score ? ` · ${score}` : ""}` : "Picks closed · Full time soon"}
        </p>
        <p className="mt-1 text-[14px] text-text-secondary">
          {match.status === "live" && votedOptionId
            ? `Picks closed. You picked ${options.find((o) => o.id === votedOptionId)?.label ?? "a side"}.`
            : "Settles itself at full time. Points land automatically."}
        </p>
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className={clsx("rounded-[18px] bg-surface-raised px-4 py-3", className)}>
        <p className={clsx(kicker, "text-text-muted")}>Prediction · locked</p>
        <p className="mt-1 text-[14px] text-text-secondary">Picks are closed. Waiting for the result.</p>
      </div>
    );
  }

  return (
    <div className={clsx("rounded-[22px] border border-border bg-surface-raised p-4", className)}>
      <p className={clsx(kicker, "text-accent")}>Settle it</p>
      <p className="mt-1 text-[17px] font-semibold tracking-[-0.02em] text-text-primary">What actually happened?</p>
      <p className="mt-0.5 text-[13px] text-text-secondary">
        {total.toLocaleString("en")} {total === 1 ? "person" : "people"} picked. The result is public and pickers can flag it for 48 hours.
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            onClick={() => setChoice(o.id)}
            className={clsx(
              "tap-scale truncate rounded-full border px-3 py-2.5 text-[14px] font-semibold",
              choice === o.id ? "border-accent bg-accent-fill text-white" : "border-border text-text-primary"
            )}
          >
            {o.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setChoice("void")}
          className={clsx(
            "tap-scale col-span-2 rounded-full border px-3 py-2.5 text-[13px] font-medium",
            choice === "void" ? "border-text-primary bg-text-primary text-background" : "border-border text-text-secondary"
          )}
        >
          Didn&apos;t happen / void
        </button>
      </div>
      <button
        type="button"
        disabled={!choice || pending}
        onClick={() =>
          startTransition(async () => {
            const r = await settlePredictionAction(comparisonId, choice === "void" ? null : choice);
            if (r.error) setMsg(r.error);
            else router.refresh();
          })
        }
        className="tap-scale mt-3 h-11 w-full rounded-full bg-this text-[15px] font-semibold text-this-contrast disabled:opacity-40"
      >
        {pending ? "Settling…" : choice === "void" ? "Void it" : choice ? `Settle: ${options.find((o) => o.id === choice)?.label}` : "Pick the result"}
      </button>
      {msg && <p className="mt-2 text-[12px] text-danger">{msg}</p>}
      <Link href="/predictions" className="mt-2 block text-center text-[12px] text-text-muted">
        How points work
      </Link>
    </div>
  );
}
