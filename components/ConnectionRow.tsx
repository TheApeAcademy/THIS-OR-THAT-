"use client";

import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { CardAccessEditor } from "@/components/CardAccessEditor";
import { formatRelativeTime } from "@/lib/relativeTime";
import type { CardVisibility } from "@/lib/cardAccess";

export function ConnectionRow({
  viewerId,
  username,
  avatarUrl,
  viewCount,
  lastViewedAt,
  followsYou,
  effective,
}: {
  viewerId: string;
  username: string;
  avatarUrl: string | null;
  viewCount: number;
  lastViewedAt: string | null;
  followsYou: boolean;
  effective: CardVisibility;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="tap-scale flex w-full items-center gap-3 border-b border-border py-3 text-left"
      >
        <Avatar name={username} src={avatarUrl} size={32} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold text-text-primary">
            {username}
            {followsYou && <span className="ml-1.5 text-[11px] font-normal text-accent">follows you</span>}
          </p>
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
            {viewCount > 0
              ? `Viewed ${viewCount}×${lastViewedAt ? ` · ${formatRelativeTime(lastViewedAt)}` : ""}`
              : "Not viewed yet"}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] ${
            effective.blocked ? "border-danger/30 text-danger" : "border-border text-text-secondary"
          }`}
        >
          {accessLabel(effective)}
        </span>
      </button>

      <CardAccessEditor
        open={open}
        onClose={() => setOpen(false)}
        viewerId={viewerId}
        viewerUsername={username}
        viewerAvatarUrl={avatarUrl}
        effective={effective}
        initialBlocked={effective.blocked}
      />
    </>
  );
}

function accessLabel(v: CardVisibility) {
  if (v.blocked) return "Blocked";
  const parts = [v.showDna, v.showPlayScore, v.showStreak, v.showAvatar3d, v.showZodiac, v.showBio];
  if (parts.every(Boolean)) return "Everything";
  if (v.showDna && parts.filter(Boolean).length === 1) return "DNA only";
  if (!parts.some(Boolean)) return "Basics only";
  return "Custom";
}
