"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Avatar } from "@/components/ui/Avatar";
import { respondToDuelAction } from "@/lib/actions/duels";
import { buzz, HAPTIC } from "@/lib/haptics";
import { SPRING_SMOOTH } from "@/lib/motion";

export interface DuelChallengeSummary {
  id: string;
  prompt: string | null;
  challengerLabel: string;
  challengerStatement: string | null;
  isDirect: boolean;
  challenger: { username: string; avatarUrl: string | null };
}

export function DuelChallengeCard({
  challenge,
  variant = "feature",
}: {
  challenge: DuelChallengeSummary;
  variant?: "feature" | "row";
}) {
  const router = useRouter();
  const [expanded, setExpanded] = useState(false);
  const [label, setLabel] = useState("");
  const [statement, setStatement] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<"accepted" | "declined" | null>(null);

  const decline = () => {
    startTransition(async () => {
      try {
        await respondToDuelAction(challenge.id, false);
        buzz(8);
        setResolved("declined");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong.");
      }
    });
  };

  const accept = () => {
    if (!label.trim()) {
      setError("Write your side of the debate first.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        const comparisonId = await respondToDuelAction(challenge.id, true, label, statement);
        buzz([...HAPTIC.success]);
        setResolved("accepted");
        if (comparisonId) router.push(`/comparison/${comparisonId}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Someone may have already claimed this.");
      }
    });
  };

  if (resolved === "declined") {
    return <p className="py-3 font-mono text-[11px] uppercase tracking-[0.1em] text-text-muted">Declined.</p>;
  }

  const field =
    "w-full rounded-[12px] border border-border bg-surface-2 px-3 py-2.5 text-[13px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent";
  const stanceFields = (
    <>
      <input
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="Your stance"
        maxLength={60}
        className={field}
        autoFocus={variant === "row"}
      />
      <textarea
        value={statement}
        onChange={(e) => setStatement(e.target.value)}
        placeholder="Make your case (optional)"
        maxLength={220}
        rows={2}
        className={`${field} resize-none`}
      />
    </>
  );

  if (variant === "row") {
    return (
      <div className="border-b border-border py-3.5">
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold text-text-primary">{challenge.prompt ?? "Open duel"}</p>
            <p className="truncate text-[12px] text-text-secondary">
              {challenge.challenger.username} says <span className="font-semibold text-text-primary">{challenge.challengerLabel}</span>
            </p>
          </div>
          {!expanded && (
            <button
              onClick={() => setExpanded(true)}
              className="tap-scale h-8 shrink-0 rounded-full bg-this px-3.5 text-[12px] font-semibold text-this-contrast"
            >
              Take it
            </button>
          )}
        </div>
        <AnimatePresence initial={false}>
          {expanded && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={SPRING_SMOOTH}
              className="space-y-2 overflow-hidden pt-3"
            >
              {challenge.challengerStatement && (
                <p className="text-[12px] italic text-text-secondary">&ldquo;{challenge.challengerStatement}&rdquo;</p>
              )}
              {stanceFields}
              <div className="flex gap-2">
                <button
                  onClick={accept}
                  disabled={isPending}
                  className="tap-scale h-10 flex-1 rounded-full bg-accent-fill text-[13px] font-semibold text-white disabled:opacity-60"
                >
                  {isPending ? "Starting…" : "Post my side"}
                </button>
                <button
                  onClick={() => setExpanded(false)}
                  disabled={isPending}
                  className="tap-scale h-10 rounded-full border border-border px-4 text-[13px] text-text-primary"
                >
                  Cancel
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      </div>
    );
  }

  return (
    <div className="rounded-[24px] border border-border bg-surface p-3.5">
      <div className="flex items-center gap-2 px-0.5">
        <Avatar name={challenge.challenger.username} src={challenge.challenger.avatarUrl} size={24} />
        <p className="text-[13px] text-text-secondary">
          <span className="font-semibold text-text-primary">{challenge.challenger.username}</span> challenged you
        </p>
      </div>
      {challenge.prompt && (
        <p className="mt-2.5 px-0.5 text-[20px] font-semibold leading-tight tracking-[-0.02em] text-text-primary">
          {challenge.prompt}
        </p>
      )}
      <div className="mt-3 flex min-h-[124px] gap-1.5">
        <div className="flex min-w-0 flex-1 flex-col justify-end rounded-[18px_6px_6px_18px] bg-this p-3 text-this-contrast">
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] opacity-50">{challenge.challenger.username}</span>
          <span className="mt-auto pt-6 text-[16px] font-semibold leading-tight">{challenge.challengerLabel}</span>
          {challenge.challengerStatement && (
            <span className="mt-0.5 line-clamp-2 text-[11px] opacity-60">&ldquo;{challenge.challengerStatement}&rdquo;</span>
          )}
        </div>
        <div
          className={`flex min-w-0 flex-1 flex-col rounded-[6px_18px_18px_6px] border border-dashed border-accent/60 p-2.5 ${
            expanded ? "gap-2" : "items-center justify-center"
          }`}
        >
          {expanded ? (
            stanceFields
          ) : (
            <button onClick={() => setExpanded(true)} className="text-[13px] font-medium text-accent">
              Your stance
            </button>
          )}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {challenge.isDirect && (
          <button
            onClick={decline}
            disabled={isPending}
            className="tap-scale h-11 flex-1 rounded-full border border-border text-[14px] font-medium text-text-primary"
          >
            Decline
          </button>
        )}
        <button
          onClick={expanded ? accept : () => setExpanded(true)}
          disabled={isPending}
          className="tap-scale h-11 flex-1 rounded-full bg-accent-fill text-[14px] font-semibold text-white disabled:opacity-60"
        >
          {isPending ? "Starting…" : expanded ? "Accept and post duel" : "Accept"}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
