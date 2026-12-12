"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { editComparisonAction } from "@/lib/actions/comparisonOwner";

/** "Fix a typo" for the author, open for 10 minutes and only until the
 * first vote - after that the words people voted on can't change. */
export function EditDebateWindow({
  comparisonId,
  deadline,
  prompt,
  options,
}: {
  comparisonId: string;
  deadline: number;
  prompt: string;
  options: { id: string; label: string }[];
}) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  const [open, setOpen] = useState(false);
  const [draftPrompt, setDraftPrompt] = useState(prompt);
  const [labels, setLabels] = useState(options);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const minsLeft = Math.ceil((deadline - now) / 60_000);
  if (minsLeft <= 0) return null;

  const save = () => {
    setError(null);
    startTransition(async () => {
      const res = await editComparisonAction(comparisonId, draftPrompt, labels);
      if (res.error) {
        setError(res.error);
        return;
      }
      setOpen(false);
      router.refresh();
    });
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="tap-scale w-full rounded-full border border-border py-2 text-xs font-semibold text-text-secondary"
      >
        ✏️ Fix a typo - {minsLeft} min left, until the first vote
      </button>
    );
  }

  return (
    <div className="space-y-2 rounded-2xl border border-border bg-surface-raised p-3">
      <input
        value={draftPrompt}
        onChange={(e) => setDraftPrompt(e.target.value)}
        maxLength={200}
        placeholder="Question (optional)"
        className="w-full rounded-lg bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none"
      />
      {labels.map((o, i) => (
        <input
          key={o.id}
          value={o.label}
          maxLength={60}
          onChange={(e) => setLabels((prev) => prev.map((p, j) => (j === i ? { ...p, label: e.target.value } : p)))}
          className="w-full rounded-lg bg-surface px-3 py-2 text-sm text-text-primary focus:outline-none"
        />
      ))}
      {error && <p className="text-xs text-red-500">{error}</p>}
      <div className="flex gap-2">
        <button
          onClick={() => setOpen(false)}
          className="tap-scale flex-1 rounded-full border border-border py-2 text-sm text-text-secondary"
        >
          Cancel
        </button>
        <button
          onClick={save}
          disabled={pending}
          className="tap-scale flex-1 rounded-full bg-accent-fill py-2 text-sm font-semibold text-white disabled:opacity-50"
        >
          {pending ? "Saving…" : "Save"}
        </button>
      </div>
    </div>
  );
}
