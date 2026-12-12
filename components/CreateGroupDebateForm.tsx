"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { createGroupDebateAction } from "@/lib/actions/groups";

interface Category {
  id: string;
  label: string;
  emoji: string | null;
}

const EXPIRY_OPTIONS = [
  { label: "No limit", hours: null },
  { label: "4 hours", hours: 4 },
  { label: "24 hours", hours: 24 },
] as const;

export function CreateGroupDebateForm({ groupId, categories }: { groupId: string; categories: Category[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [opponentLabel, setOpponentLabel] = useState("");
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? "");
  const [expiryHours, setExpiryHours] = useState<number | null>(24);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="tap-scale flex w-full items-center justify-between rounded-[16px] bg-surface px-4 py-3 text-left"
      >
        <span>
          <span className="block font-mono text-[11px] uppercase tracking-[0.12em] text-accent">Group debate</span>
          <span className="block text-[14px] font-semibold text-text-primary">Challenge another group</span>
        </span>
        <span className="rounded-full bg-accent-fill px-3.5 py-1.5 text-[12px] font-semibold text-white">Start</span>
      </button>
    );
  }

  const submit = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const id = await createGroupDebateAction({
        groupId,
        opponentLabel,
        opponentGroupId: null,
        prompt: prompt || null,
        categoryId: categoryId || null,
        expiresInHours: expiryHours,
      });
      router.push(`/comparison/${id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-2 rounded-[18px] bg-surface p-4">
      <input
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="What's the debate? (optional)"
        maxLength={200}
        className="h-11 w-full rounded-[12px] border border-border bg-background px-3.5 text-[14px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
      />
      <input
        value={opponentLabel}
        onChange={(e) => setOpponentLabel(e.target.value)}
        placeholder="Who's the other side? e.g. 'Drake fans'"
        maxLength={60}
        className="h-11 w-full rounded-[12px] border border-border bg-background px-3.5 text-[14px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
      />
      {categories.length > 0 && (
        <select
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          className="h-11 w-full rounded-[12px] border border-border bg-background px-3.5 text-[14px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.emoji} {c.label}
            </option>
          ))}
        </select>
      )}
      <div className="flex flex-wrap gap-2">
        {EXPIRY_OPTIONS.map((opt) => (
          <button
            key={opt.label}
            type="button"
            onClick={() => setExpiryHours(opt.hours)}
            className={`tap-scale rounded-full border px-3 py-1.5 text-sm font-medium ${
              expiryHours === opt.hours ? "border-accent bg-accent/15 text-accent" : "border-border text-text-secondary"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <div className="flex gap-2">
        <Button className="flex-1" onClick={submit} disabled={!opponentLabel.trim() || isSubmitting}>
          {isSubmitting ? "Starting…" : "Start debate"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)} disabled={isSubmitting}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
