"use client";

import { useEffect, useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { ChevronLeftIcon, LightbulbIcon } from "@/components/ui/icons";
import { PollOptions } from "@/components/poll/PollOptions";
import { PollTitle, pollTitleSize } from "@/components/poll/PollTitle";
import type { PollLayout } from "@/lib/pollLayout";

export interface PreviewOption {
  label: string;
  file: File | null;
  stockImageUrl?: string | null;
}

// Full-screen stand-in for the live feed card ("Live preview · how it
// appears in the feed") so the creator sees the real layout before posting.
export function CreatePreview({
  prompt,
  options,
  funFact,
  layout = "auto",
  username,
  onEdit,
  onPublish,
  isSubmitting,
  error,
}: {
  prompt: string;
  options: PreviewOption[];
  funFact?: string | null;
  layout?: PollLayout;
  username?: string | null;
  onEdit: () => void;
  onPublish: () => void;
  isSubmitting: boolean;
  error: string | null;
}) {
  const uploadUrls = useMemo(() => options.map((o) => (o.file ? URL.createObjectURL(o.file) : null)), [options]);
  useEffect(() => {
    return () => {
      for (const url of uploadUrls) if (url) URL.revokeObjectURL(url);
    };
  }, [uploadUrls]);

  const heading = prompt.trim() || options.map((o) => o.label.trim() || "?").join(" or ") + "?";
  const pollOptions = options.map((o, i) => ({
    id: String(i),
    label: o.label.trim() || `Option ${i + 1}`,
    imageUrl: uploadUrls[i] ?? o.stockImageUrl ?? null,
    voteCount: 0,
  }));

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-background"
      style={{ paddingTop: "var(--safe-top)", paddingBottom: "var(--safe-bottom)" }}
    >
      <div className="flex shrink-0 items-center gap-3 px-4 py-3">
        <button
          type="button"
          onClick={onEdit}
          disabled={isSubmitting}
          aria-label="Back to editing"
          className="tap-scale flex h-9 w-9 items-center justify-center rounded-full text-text-primary"
        >
          <ChevronLeftIcon size={20} />
        </button>
        <p className="label-mono flex-1 text-center text-text-muted">Live preview · how it appears in the feed</p>
        <div className="h-9 w-9 shrink-0" aria-hidden />
      </div>

      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto pb-4">
        <div className="flex items-center gap-2.5 px-5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold text-text-primary">
            {(username ?? "Y").charAt(0).toUpperCase()}
          </span>
          <span className="text-sm font-semibold text-text-primary">{username ?? "you"}</span>
          <span className="text-sm text-text-muted">now</span>
        </div>
        <PollTitle text={heading} size={pollTitleSize(heading)} className="mx-5 mb-[18px] mt-4" />
        <div className="px-3">
          <PollOptions
            options={pollOptions}
            layout={layout}
            hasVoted={false}
            votedOptionId={null}
            pctFor={() => 0}
            onVote={() => {}}
          />
        </div>
        {funFact && (
          <p className="mx-5 mt-4 flex items-start gap-1.5 text-sm text-text-secondary">
            <LightbulbIcon size={14} className="mt-0.5 shrink-0 text-accent" />
            <span>{funFact}</span>
          </p>
        )}
      </div>

      <div className="shrink-0 space-y-2 px-4 py-3">
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onEdit} disabled={isSubmitting}>
            Edit
          </Button>
          <Button className="flex-1" onClick={onPublish} disabled={isSubmitting}>
            {isSubmitting ? "Posting…" : "Post poll"}
          </Button>
        </div>
      </div>
    </div>
  );
}
