"use client";

import { useEffect, useState } from "react";
import { OnboardingRail, RailOffset } from "@/components/onboarding/OnboardingRail";
import { createClient } from "@/lib/supabase/client";
import { CardRevealCard } from "@/components/CardRevealCard";

interface RevealData {
  username: string;
  displayName: string | null;
  profilePhotoUrl: string | null;
  avatarUrl: string | null;
  topRows: { slug: string; label: string; emoji: string | null }[];
}

// The last step of onboarding: the card reveal, then straight into the feed.
// Bio, avatar and the "about you" questions live on the profile page now
// (with a "finish your card" nudge) instead of holding people at the door.
export function OnboardingReview({
  votesSettled,
  onFinish,
  step,
  steps,
}: {
  step?: number;
  steps?: number;
  // Swipes save in the background; wait for them so the DNA shown is whole.
  votesSettled: Promise<unknown>;
  onFinish: () => Promise<string | null>;
}) {
  const [revealData, setRevealData] = useState<RevealData | null>(null);
  const [revealDone, setRevealDone] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await votesSettled.catch(() => {});
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;
      const [{ data: profile }, { data: dna }, { data: categories }] = await Promise.all([
        supabase.from("profiles").select("username, display_name, profile_photo_url, avatar_url").eq("id", user.id).single(),
        supabase.from("preference_dna").select("breakdown").eq("user_id", user.id).maybeSingle(),
        supabase.from("categories").select("slug, label, emoji"),
      ]);
      const meta = new Map((categories ?? []).map((c) => [c.slug, c]));
      const breakdown = (dna?.breakdown ?? {}) as Record<string, { pct: number }>;
      const topRows = Object.entries(breakdown)
        .sort((a, b) => b[1].pct - a[1].pct)
        .map(([slug]) => ({ slug, label: meta.get(slug)?.label ?? slug, emoji: meta.get(slug)?.emoji ?? null }));
      if (cancelled) return;
      setRevealData({
        username: profile?.username ?? "you",
        displayName: profile?.display_name ?? null,
        profilePhotoUrl: profile?.profile_photo_url ?? null,
        avatarUrl: profile?.avatar_url ?? null,
        topRows,
      });
    })().catch(() => {
      // Can't load the reveal - don't block sign-up on it.
      if (!cancelled) setRevealDone(true);
    });
    return () => {
      cancelled = true;
    };
  }, [votesSettled]);

  const complete = async () => {
    setCompleting(true);
    setError(null);
    const err = await onFinish();
    // On success we navigate away; only an error lands back here.
    if (err) {
      setError(err);
      setCompleting(false);
    }
  };

  return (
    <RailOffset>
    <OnboardingRail step={step ?? 0} />
    <div
      className="mx-auto flex h-[100dvh] max-w-md flex-col items-center gap-6 px-6"
      style={{ paddingTop: "calc(var(--safe-top) + 20px)", paddingBottom: "calc(var(--safe-bottom) + 24px)" }}
    >
      {steps ? (
        <div className="flex w-full gap-1.5 lg:hidden">
          {Array.from({ length: steps }, (_, i) => (
            <span key={i} className={`h-[3px] flex-1 rounded-full ${i <= (step ?? 0) ? "bg-text-primary" : "bg-surface-2"}`} />
          ))}
        </div>
      ) : null}
      <div className="mt-4 text-center">
        <p className="text-[32px] font-semibold leading-[1.02] tracking-[-0.035em] text-text-primary">
          Meet your <span className="font-serif font-normal italic text-text-secondary">card.</span>
        </p>
        <p className="mt-2 text-[14px] text-text-secondary">
          {revealData ? "This is you - share it instead of a phone number." : "Reading your picks…"}
        </p>
      </div>
      {revealData && (
        <CardRevealCard
          username={revealData.username}
          displayName={revealData.displayName}
          bio=""
          profilePhotoUrl={revealData.profilePhotoUrl}
          avatarUrl={revealData.avatarUrl}
          avatarModelUrl={null}
          topRows={revealData.topRows}
          onRevealComplete={() => setRevealDone(true)}
        />
      )}
      {error && <p className="text-sm text-danger">{error}</p>}
      {revealDone && (
        <div className="mt-auto w-full space-y-2 text-center">
          <button
            className="flex h-[52px] w-full items-center justify-center rounded-full bg-this text-[15px] font-semibold text-this-contrast disabled:opacity-60"
            onClick={complete}
            disabled={completing}
          >
            {completing ? "Opening your feed…" : "Start voting"}
          </button>
          <p className="text-[12px] text-text-muted">Add a bio and avatar any time from your profile.</p>
        </div>
      )}
    </div>
    </RailOffset>
  );
}
