import { LocalTime } from "@/components/ui/LocalTime";
import { AchievementBadges } from "@/components/AchievementBadges";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isProActive } from "@/lib/entitlements";
import { DnaBreakdown, type DnaRow } from "@/components/DnaBreakdown";
import { DnaCard } from "@/components/DnaCard";
import { RecentPicks, type PickRow } from "@/components/RecentPicks";
import { TellMeAboutMe } from "@/components/TellMeAboutMe";
import { AskProfileQuestion } from "@/components/AskProfileQuestion";
import { ProfileHero } from "@/components/ProfileHero";
import type { DicebearChoice } from "@/components/DicebearAvatarBuilder";
import { getArchetype } from "@/lib/archetype";
import { computeVerdict } from "@/lib/verdict";
import { isExpired } from "@/lib/countdown";

export const dynamic = "force-dynamic";

interface VoteWithComparison {
  comparison_id: string;
  option_id: string;
  comparisons: { comparison_options: { id: string; label: string; vote_count: number }[] } | null;
}

interface VoteForStreak {
  option_id: string;
  comparisons: { expires_at: string | null; comparison_options: { id: string; vote_count: number }[] } | null;
}

export default async function ProfilePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const results = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "username, display_name, avatar_url, avatar_model_url, avatar_meta, avatar_upgraded_at, avatar_upgrade_prompt_dismissed_at, profile_photo_url, is_admin, bio, social_links, ai_bio, zodiac_sign, current_streak, longest_streak, streak_freezes, last_active_date, show_play_score, show_streak, show_dna, show_avatar_3d, show_zodiac, show_bio, follower_count, following_count, card_requires_follow, muted_notification_types, discoverable_by_email, discoverable_by_phone, suggest_to_others, hide_sensitive_content, verification_type, deactivated_at, data_consent, is_pro, pro_expires_at, anonymous_mode, reputation"
      )
      .eq("id", user.id)
      .single(),
    supabase.from("preference_dna").select("breakdown").eq("user_id", user.id).maybeSingle(),
    supabase.from("votes").select("*", { count: "exact", head: true }).eq("user_id", user.id),
    supabase.from("categories").select("slug, label, emoji"),
    supabase
      .from("votes")
      .select("comparison_id, option_id, comparisons(comparison_options!comparison_options_comparison_id_fkey(id, label, vote_count))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(8)
      .returns<VoteWithComparison[]>(),
    supabase.from("cards").select("ai_summary, theme, share_slug").eq("user_id", user.id).maybeSingle(),
    supabase.from("profile_answers").select("question_key, answer").eq("user_id", user.id),
    supabase
      .from("notifications")
      .select("*", { count: "exact", head: true })
      .eq("recipient_id", user.id)
      .eq("type", "card_view")
      .is("read_at", null),
    supabase
      .from("votes")
      .select("option_id, comparisons(expires_at, comparison_options!comparison_options_comparison_id_fkey(id, vote_count))")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .returns<VoteForStreak[]>(),
    supabase.from("achievements").select("type").eq("user_id", user.id),
  ]);

  const QUERY_LABELS = [
    "profile",
    "preference_dna",
    "totalVotes",
    "categories",
    "recentVotes",
    "card",
    "answerRows",
    "unreadConnections",
    "streakVotes",
  ];
  results.forEach((result, i) => {
    if ("error" in result && result.error) {
      console.error(`[profile page] ${QUERY_LABELS[i]} query failed:`, result.error);
    }
  });

  const [
    { data: profile },
    { data: dna },
    { count: totalVotes },
    { data: categories },
    { data: recentVotes },
    { data: card },
    { data: answerRows },
    { count: unreadConnections },
    { data: streakVotes },
    { data: achievementRows },
  ] = results;


  const categoryMeta = new Map((categories ?? []).map((c) => [c.slug, c]));
  const breakdown = (dna?.breakdown ?? {}) as Record<string, { votes: number; pct: number }>;

  const rows: DnaRow[] = Object.entries(breakdown)
    .map(([slug, value]) => ({
      slug,
      label: categoryMeta.get(slug)?.label ?? slug,
      emoji: categoryMeta.get(slug)?.emoji ?? null,
      pct: value.pct,
      votes: value.votes,
    }))
    .sort((a, b) => b.pct - a.pct);

  const archetype = getArchetype(rows[0]?.slug, profile?.username ?? "");

  const picks: PickRow[] = (recentVotes ?? [])
    .map((v) => {
      const options = v.comparisons?.comparison_options ?? [];
      const chosen = options.find((o) => o.id === v.option_id);
      const other = options.find((o) => o.id !== v.option_id);
      if (!chosen || !other) return null;
      const total = options.reduce((n, o) => n + o.vote_count, 0);
      const max = Math.max(...options.map((o) => o.vote_count));
      const side: PickRow["side"] = total >= 10 ? (chosen.vote_count >= max ? "majority" : "minority") : null;
      return { comparisonId: v.comparison_id, chosenLabel: chosen.label, otherLabel: other.label, side };
    })
    .filter((p) => p !== null);

  const initialAnswers = Object.fromEntries((answerRows ?? []).map((a) => [a.question_key, a.answer]));

  // Winning-streak: consecutive *resolved* (expired, time-boxed) debates,
  // most recent first, where this user's pick was among the winners -
  // computed live from vote counts (no schema for it), same computeVerdict
  // logic the feed uses. Comparisons with no deadline never resolve, so
  // they're skipped rather than breaking the streak.
  // Minority rate over recent picks with enough votes to call a majority.
  let judged = 0;
  let minority = 0;
  for (const v of streakVotes ?? []) {
    const opts = v.comparisons?.comparison_options ?? [];
    const total = opts.reduce((n, o) => n + o.vote_count, 0);
    if (total < 10) continue;
    const max = Math.max(...opts.map((o) => o.vote_count));
    const mine = opts.find((o) => o.id === v.option_id);
    if (!mine) continue;
    judged += 1;
    if (mine.vote_count < max) minority += 1;
  }
  const minorityPct = judged >= 5 ? Math.round((minority / judged) * 100) : null;

  let debateWinStreak = 0;
  for (const v of streakVotes ?? []) {
    if (!v.comparisons?.expires_at || !isExpired(v.comparisons.expires_at)) continue;
    const verdict = computeVerdict(
      v.comparisons.comparison_options.map((o) => ({ id: o.id, voteCount: o.vote_count }))
    );
    if (!verdict.hasVotes) continue;
    if (verdict.winnerIds.includes(v.option_id)) {
      debateWinStreak += 1;
    } else {
      break;
    }
  }

  const { data: scheduled } = await supabase
    .from("comparisons")
    .select("id, prompt, opens_at, comparison_options!comparison_options_comparison_id_fkey(label)")
    .eq("creator_id", user.id)
    .eq("status", "scheduled")
    .order("opens_at", { ascending: true })
    .limit(20);

  const dnaCard = (
    <DnaCard
      username={profile?.username ?? "?"}
      photoUrl={profile?.profile_photo_url ?? profile?.avatar_url ?? null}
      totalVotes={totalVotes ?? 0}
      archetype={archetype}
      rows={rows}
      minorityPct={minorityPct}
    />
  );

  // S2-Profile (Claude Design): on desktop the profile is the main column and
  // a sticky side panel holds the DNA and a live preview of your card.
  return (
    <div className="mx-auto max-w-md px-4 pb-6 lg:grid lg:max-w-[1080px] lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-8">
    <div className="min-w-0 space-y-5">
      <div className="flex items-center justify-between pt-3">
        <p className="text-[17px] font-semibold text-text-primary">{profile?.username}</p>
        <div className="flex items-center gap-1">
          <Link href="/card" aria-label="Share your card" className="tap-scale flex h-10 w-10 items-center justify-center rounded-full text-text-primary">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M4 12 20 4l-6 16-2.5-7L4 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <Link href="/profile/settings" aria-label="Settings" className="tap-scale relative flex h-10 w-10 items-center justify-center rounded-full text-text-primary">
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden>
              <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
              <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            {!!unreadConnections && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent" />}
          </Link>
        </div>
      </div>

      <div className="lg:hidden">{dnaCard}</div>

      <ProfileHero
        username={profile?.username ?? "?"}
        displayName={profile?.display_name ?? null}
        photoUrl={profile?.profile_photo_url ?? null}
        avatarUrl={profile?.avatar_url ?? null}
        avatarModelUrl={profile?.avatar_model_url ?? null}
        isPro={isProActive(profile)}
        userId={user.id}
        userEmail={user.email ?? ""}
        dicebearOptions={
          (profile?.avatar_meta as { dicebear?: { options?: Partial<DicebearChoice> } } | null)?.dicebear?.options ??
          null
        }
        hasUpgraded={!!profile?.avatar_upgraded_at}
        upgradeDismissed={!!profile?.avatar_upgrade_prompt_dismissed_at}
        totalVotes={totalVotes ?? 0}
        followerCount={profile?.follower_count ?? 0}
        currentStreak={profile?.current_streak ?? 0}
        longestStreak={profile?.longest_streak ?? 0}
        streakFreezes={profile?.streak_freezes ?? 0}
        zodiacSign={profile?.zodiac_sign ?? null}
        debateWinStreak={debateWinStreak}
        verificationType={(profile?.verification_type as "none" | "identity" | "social") ?? "none"}
      />

      {(!profile?.bio?.trim() || Object.keys(initialAnswers).length === 0) && (
        <Link href="/profile/settings" className="flex items-center justify-between gap-3 rounded-[20px] bg-accent-soft px-4 py-3.5">
          <span>
            <span className="block text-[15px] font-semibold text-text-primary">Finish your card</span>
            <span className="block text-xs text-text-secondary">Cards with a bio get opened way more when shared.</span>
          </span>
          <span className="text-accent">→</span>
        </Link>
      )}

      {(scheduled ?? []).length > 0 && (
        <div>
          <p className="section-label mb-2">Scheduled · {scheduled!.length}</p>
          <div className="space-y-2">
            {scheduled!.map((c) => (
              <Link
                key={c.id}
                href={`/comparison/${c.id}`}
                className="flex items-center justify-between gap-3 rounded-[18px] border border-dashed border-border-strong px-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold text-text-primary">
                    {c.prompt || c.comparison_options.map((o) => o.label).join(" or ")}
                  </span>
                  <span className="block text-[12px] text-text-secondary">
                    Goes live{" "}
                    {c.opens_at && (
                      <LocalTime iso={c.opens_at} options={{ weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }} />
                    )}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 font-mono text-[11px] uppercase tracking-[0.08em] text-accent">Scheduled</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {picks.length > 0 && (
        <div>
          <p className="section-label mb-1">Recent picks</p>
          <RecentPicks picks={picks} />
        </div>
      )}

      <TellMeAboutMe initialSummary={card?.ai_summary ?? null} />
      <AskProfileQuestion />

      <AchievementBadges
        earned={(achievementRows ?? []).map((a) => a.type)}
        reputation={profile?.reputation ?? 0}
      />

      {rows.length > 0 && (
        <div className="lg:hidden">
          <p className="section-label mb-3">Preference DNA</p>
          <DnaBreakdown rows={rows} />
        </div>
      )}
    </div>
    <aside className="hidden space-y-4 pt-3 lg:sticky lg:top-4 lg:block">
      {dnaCard}
      {rows.length > 0 && (
        <div className="rounded-[20px] border border-border bg-surface p-4">
          <p className="section-label mb-3">Preference DNA</p>
          <DnaBreakdown rows={rows} />
        </div>
      )}
      {card?.share_slug && (
        <Link href="/card" className="block rounded-[20px] border border-border bg-surface p-4 transition-colors hover:border-border-strong">
          <span className="mb-3 flex items-baseline justify-between">
            <span className="text-[17px] font-semibold text-text-primary">Your card</span>
            <span className="text-[13px] font-semibold text-accent">Share card</span>
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/card/${card.share_slug}/image/post`} alt="Your card" className="w-full rounded-[14px]" loading="lazy" />
        </Link>
      )}
    </aside>
    </div>
  );
}
