"use client";

import { useState, useTransition } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Avatar } from "@/components/ui/Avatar";
import {
  togglePinAction,
  toggleCommentsLockedAction,
  getVotersAction,
  type VoterRow,
} from "@/lib/actions/comparisonOwner";
import { buzz, HAPTIC } from "@/lib/haptics";

export function PostOptionsMenu({
  open,
  onClose,
  comparisonId,
  initialPinned,
  initialLocked,
}: {
  open: boolean;
  onClose: () => void;
  comparisonId: string;
  initialPinned: boolean;
  initialLocked: boolean;
}) {
  const [pinned, setPinned] = useState(initialPinned);
  const [locked, setLocked] = useState(initialLocked);
  const [votersOpen, setVotersOpen] = useState(false);
  const [voters, setVoters] = useState<VoterRow[] | null>(null);
  const [, startTransition] = useTransition();

  const togglePin = () => {
    const next = !pinned;
    setPinned(next);
    buzz(HAPTIC.confirm);
    startTransition(async () => {
      try {
        await togglePinAction(comparisonId, next);
      } catch {
        setPinned(!next);
      }
    });
  };

  const toggleLock = () => {
    const next = !locked;
    setLocked(next);
    buzz(HAPTIC.toggle);
    startTransition(async () => {
      try {
        await toggleCommentsLockedAction(comparisonId, next);
      } catch {
        setLocked(!next);
      }
    });
  };

  const openVoters = () => {
    setVotersOpen(true);
    if (voters === null) {
      startTransition(async () => {
        try {
          setVoters(await getVotersAction(comparisonId));
        } catch {
          setVoters([]);
        }
      });
    }
  };

  return (
    <>
      <Sheet open={open} onClose={onClose}>
        <p className="pb-2 text-[15px] font-semibold text-text-primary">Your poll</p>
        <div className="divide-y divide-border">
          <MenuRow glyph="↥" label={pinned ? "Unpin from profile" : "Pin to profile"} onClick={togglePin} />
          <MenuRow glyph="⊘" label="Lock comments" value={locked ? "On" : "Off"} onClick={toggleLock} />
          <MenuRow glyph="◎" label="See who voted" onClick={openVoters} />
        </div>
      </Sheet>

      <Sheet open={votersOpen} onClose={() => setVotersOpen(false)}>
        <div className="max-h-[60vh] space-y-1 overflow-y-auto py-1">
          <p className="pb-2 text-[22px] font-semibold tracking-[-0.03em] text-text-primary">Who voted</p>
          {voters === null && <p className="px-3 py-4 text-sm text-text-secondary">Loading…</p>}
          {voters?.length === 0 && <p className="px-3 py-4 text-sm text-text-secondary">No votes yet.</p>}
          {voters?.map((v) => (
            <div key={v.userId} className="flex items-center gap-3 border-b border-border py-2.5">
              <Avatar name={v.username} src={v.avatarUrl} size={30} />
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium text-text-primary">{v.username}</span>
              <span className="shrink-0 font-mono text-[11px] text-text-secondary">{v.optionLabel}</span>
            </div>
          ))}
        </div>
      </Sheet>
    </>
  );
}

function MenuRow({ glyph, label, value, onClick }: { glyph: string; label: string; value?: string; onClick: () => void }) {
  return (
    <button onClick={onClick} className="tap-scale flex w-full items-center gap-3.5 py-3.5 text-left">
      <span className="w-5 text-center text-[15px] text-text-secondary" aria-hidden>
        {glyph}
      </span>
      <span className="flex-1 text-[15px] text-text-primary">{label}</span>
      {value && <span className="text-[13px] text-text-muted">{value}</span>}
    </button>
  );
}
