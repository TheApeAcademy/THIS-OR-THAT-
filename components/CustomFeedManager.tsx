"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { createCustomFeedAction, deleteCustomFeedAction, type CustomFeedRow } from "@/lib/actions/customFeeds";
import type { FollowedTopic } from "@/lib/actions/topics";

export function CustomFeedManager({
  initialFeeds,
  followedTopics,
}: {
  initialFeeds: CustomFeedRow[];
  followedTopics: FollowedTopic[];
}) {
  const router = useRouter();
  const [feeds, setFeeds] = useState(initialFeeds);
  const [name, setName] = useState("");
  const [selectedTopicIds, setSelectedTopicIds] = useState<string[]>([]);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const toggleTopic = (id: string) => {
    setSelectedTopicIds((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  };

  const create = () => {
    setError(null);
    startTransition(async () => {
      try {
        await createCustomFeedAction(name, selectedTopicIds);
        setName("");
        setSelectedTopicIds([]);
        router.refresh();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't create feed.");
      }
    });
  };

  const remove = (id: string) => {
    setFeeds((prev) => prev.filter((f) => f.id !== id));
    deleteCustomFeedAction(id).catch(() => router.refresh());
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        {feeds.length === 0 ? (
          <p className="text-sm text-text-secondary">No custom feeds yet - bundle topics you follow below.</p>
        ) : (
          feeds.map((f) => (
            <div key={f.id} className="flex items-start justify-between gap-3 rounded-[18px] bg-surface p-4">
              <Link href={`/feed/${f.id}`} className="min-w-0 flex-1">
                <p className="text-[15px] font-semibold text-text-primary">{f.name}</p>
                <span className="mt-2 flex flex-wrap gap-1.5">
                  {f.topics.length === 0 ? (
                    <span className="text-[12px] text-text-muted">No topics</span>
                  ) : (
                    f.topics.map((t) => (
                      <span key={t.id} className="rounded-full border border-border px-2.5 py-0.5 text-[12px] text-text-secondary">
                        {t.label}
                      </span>
                    ))
                  )}
                </span>
              </Link>
              <button type="button" onClick={() => remove(f.id)} className="tap-scale text-[12px] text-text-muted">
                Delete
              </button>
            </div>
          ))
        )}
      </div>

      <div className="space-y-3 rounded-[18px] border border-dashed border-border-strong p-4">
        <p className="text-[15px] font-semibold text-text-primary">+ New feed</p>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Feed name (e.g. My Cars)"
          className="h-11 w-full rounded-[12px] border border-border bg-surface px-3.5 text-[14px] text-text-primary outline-none placeholder:text-text-muted focus:border-accent"
        />

        {followedTopics.length === 0 ? (
          <p className="text-xs text-text-secondary">
            Follow a topic first (from Search or a debate) to bundle it into a feed.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {followedTopics.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleTopic(t.id)}
                className={clsx(
                  "tap-scale rounded-full border px-3 py-1.5 text-[13px] font-medium",
                  selectedTopicIds.includes(t.id)
                    ? "border-this bg-this text-this-contrast"
                    : "border-border text-text-secondary"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
        )}

        {error && <p className="text-xs text-danger">{error}</p>}

        <button
          type="button"
          onClick={create}
          disabled={isPending || !name.trim() || selectedTopicIds.length === 0}
          className="tap-scale h-11 w-full rounded-full bg-accent-fill text-[14px] font-semibold text-white disabled:opacity-40"
        >
          Create feed
        </button>
      </div>
    </div>
  );
}
