"use client";

import { formatCount } from "@/lib/formatCount";

import { useEffect, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/Button";
import { UpgradeProButton } from "@/components/UpgradeProButton";
import { ProfilePhotoUpload } from "@/components/ProfilePhotoUpload";
import { ZodiacChip } from "@/components/ZodiacChip";
import { VerifiedBadge } from "@/components/VerifiedBadge";
import { Confetti } from "@/components/ui/Confetti";
import { FlameIcon, TrophyIcon } from "@/components/ui/icons";
import { dismissAvatarUpgradePromptAction } from "@/lib/actions/avatar";
import { buzz, HAPTIC } from "@/lib/haptics";

const STREAK_MILESTONES = [7, 30, 100];

type FlameTier = "plain" | "bold" | "glow" | "epic";

function flameTier(streak: number): FlameTier {
  if (streak >= 100) return "epic";
  if (streak >= 30) return "glow";
  if (streak >= 7) return "bold";
  return "plain";
}

function StreakFlame({ tier }: { tier: FlameTier }) {
  if (tier === "plain") return <FlameIcon size={12} />;
  const size = tier === "bold" ? 14 : tier === "glow" ? 16 : 18;
  return (
    <motion.span
      className="inline-flex"
      animate={tier === "epic" ? { scale: [1, 1.18, 1] } : undefined}
      transition={tier === "epic" ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" } : undefined}
      style={tier !== "bold" ? { filter: "drop-shadow(0 0 4px rgba(255,255,255,0.9))" } : undefined}
    >
      <FlameIcon size={size} />
    </motion.span>
  );
}

const AvatarStudio = dynamic(() => import("@/components/AvatarStudio").then((m) => m.AvatarStudio), {
  ssr: false,
});

export function ProfileHero({
  username,
  displayName,
  photoUrl,
  avatarUrl,
  avatarModelUrl,
  isPro,
  userId,
  userEmail,
  dicebearOptions = null,
  hasUpgraded,
  upgradeDismissed,
  totalVotes,
  followerCount,
  currentStreak,
  longestStreak,
  streakFreezes = 0,
  birthdate = null,
  debateWinStreak = 0,
  verificationType = "none",
}: {
  username: string;
  displayName: string | null;
  photoUrl: string | null;
  avatarUrl: string | null;
  avatarModelUrl: string | null;
  isPro: boolean;
  userId: string;
  userEmail: string;
  dicebearOptions?: Partial<import("@/components/DicebearAvatarBuilder").DicebearChoice> | null;
  hasUpgraded: boolean;
  upgradeDismissed: boolean;
  totalVotes: number;
  followerCount: number;
  currentStreak: number;
  longestStreak: number;
  streakFreezes?: number;
  birthdate?: string | null;
  /** Consecutive resolved (expired) debates this user backed the winning side of. */
  debateWinStreak?: number;
  verificationType?: "none" | "identity" | "social";
}) {
  const [studioOpen, setStudioOpen] = useState(false);
  const [optimisticAvatarUrl, setOptimisticAvatarUrl] = useState(avatarUrl);
  const [optimisticAvatarModelUrl, setOptimisticAvatarModelUrl] = useState(avatarModelUrl);
  const [optimisticUpgraded, setOptimisticUpgraded] = useState(hasUpgraded);
  const [optimisticDismissed, setOptimisticDismissed] = useState(upgradeDismissed);
  const [isPending, startTransition] = useTransition();
  const [celebrateMilestone, setCelebrateMilestone] = useState<number | null>(null);

  useEffect(() => {
    const highest = STREAK_MILESTONES.filter((m) => currentStreak >= m).pop();
    if (!highest) return;
    const key = `streak-milestone-${username}`;
    let seen = 0;
    try {
      seen = Number(localStorage.getItem(key) ?? "0");
    } catch {
      return;
    }
    if (highest <= seen) return;
    try {
      localStorage.setItem(key, String(highest));
    } catch {
      // ignore - worst case the celebration replays next visit
    }
    const showTimeout = setTimeout(() => {
      setCelebrateMilestone(highest);
      buzz([...HAPTIC.success]);
    }, 0);
    const hideTimeout = setTimeout(() => setCelebrateMilestone(null), 1800);
    return () => {
      clearTimeout(showTimeout);
      clearTimeout(hideTimeout);
    };
  }, [currentStreak, username]);

  const dismiss = () => {
    setOptimisticDismissed(true);
    startTransition(async () => {
      await dismissAvatarUpgradePromptAction();
    });
  };

  const handleSaved = (modelUrl: string) => {
    setOptimisticAvatarModelUrl(modelUrl);
    setOptimisticUpgraded(true);
  };

  const handleDicebearSaved = (newAvatarUrl: string) => {
    setOptimisticAvatarUrl(newAvatarUrl);
  };

  const showUpgradeBanner = !optimisticDismissed && (!isPro || !optimisticUpgraded);

  return (
    <div className="space-y-3">
      <div className="relative flex items-center gap-3.5">
        <ProfilePhotoUpload username={username} photoUrl={photoUrl} size={56} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-[17px] font-semibold text-text-primary">
            {displayName || username}
            {verificationType !== "none" && <VerifiedBadge type={verificationType} />}
          </p>
          <div className="flex items-center gap-1.5">
            <p className="text-sm text-text-muted">@{username}</p>
            <ZodiacChip birthdate={birthdate} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => setStudioOpen(true)}
          className="tap-scale h-9 shrink-0 rounded-full border border-border-strong px-3.5 text-[13px] font-semibold text-text-primary"
        >
          {optimisticUpgraded ? "Avatar" : "Build avatar"}
        </button>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <StatTile value={totalVotes} label="Votes" />
        <StatTile
          value={currentStreak}
          label={longestStreak > currentStreak ? `Day streak · best ${longestStreak}` : "Day streak"}
          icon={currentStreak > 0 ? <StreakFlame tier={flameTier(currentStreak)} /> : null}
        />
        <StatTile value={followerCount} label="Followers" />
      </div>
      {(streakFreezes > 0 || debateWinStreak > 1) && (
        <div className="flex flex-wrap gap-1.5">
          {streakFreezes > 0 && <span className="tag-pill">🧊 {streakFreezes} streak freeze{streakFreezes === 1 ? "" : "s"}</span>}
          {debateWinStreak > 1 && (
            <span className="tag-pill inline-flex items-center gap-1">
              <TrophyIcon size={11} /> {debateWinStreak} debate win streak
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Link href="/card" className="tap-scale flex h-12 items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white">
          Share card
        </Link>
        <Link
          href="/profile/connections"
          className="tap-scale flex h-12 items-center justify-center rounded-full border border-border-strong text-[15px] font-semibold text-text-primary"
        >
          Compare
        </Link>
      </div>

      <AnimatePresence>
        {celebrateMilestone && (
          <motion.div
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
          >
            <div className="relative flex items-center gap-2 rounded-full bg-black/70 px-5 py-2.5 backdrop-blur-sm">
              <Confetti count={16} radius={90} />
              <span className="text-2xl">🔥</span>
              <p className="text-sm font-semibold text-white">{celebrateMilestone}-day streak!</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {showUpgradeBanner && (
        <div className="flex gap-3 rounded-[20px] bg-surface-raised p-4">
          <div className="flex h-12 w-12 shrink-0 overflow-hidden rounded-full">
            <span className="flex-1 bg-this" />
            <span className="flex-1 bg-accent" />
          </div>
          <div className="flex-1 space-y-2">
            <div>
              <p className="text-sm font-semibold text-text-primary">
                {isPro ? "Upgrade your avatar to 3D" : "Unlock a 3D avatar with Pro"}
              </p>
              <p className="text-xs text-text-secondary">
                {isPro
                  ? "Build a professional, fully-rendered 3D avatar - new hair, faces, and outfits."
                  : "A fully-rendered, standing 3D avatar - new hair, faces, and outfits. Free accounts get a 2D avatar builder instead."}
              </p>
            </div>
            <div className="flex gap-2">
              {isPro ? (
                <Button size="sm" onClick={() => setStudioOpen(true)}>
                  Upgrade now
                </Button>
              ) : (
                <UpgradeProButton userId={userId} userEmail={userEmail} label="Go Pro" />
              )}
              <Button variant="ghost" size="sm" onClick={dismiss} disabled={isPending}>
                Not now
              </Button>
            </div>
          </div>
        </div>
      )}

      {studioOpen && (
        <AvatarStudio
          avatarUrl={optimisticAvatarUrl}
          avatarModelUrl={optimisticAvatarModelUrl}
          isPro={isPro}
          userId={userId}
          userEmail={userEmail}
          dicebearOptions={dicebearOptions}
          onSaved={handleSaved}
          onDicebearSaved={handleDicebearSaved}
          onClose={() => setStudioOpen(false)}
        />
      )}
    </div>
  );
}

function StatTile({ value, label, icon }: { value: number; label: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-[18px] bg-surface-raised px-3.5 py-3">
      <p className="flex items-center gap-1 text-[24px] font-semibold leading-none tracking-[-0.04em] text-text-primary">
        {formatCount(value)}
        {icon}
      </p>
      <p className="label-mono mt-2 truncate text-[11px] text-text-muted">{label}</p>
    </div>
  );
}
