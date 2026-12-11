import { createClient } from "@/lib/supabase/server";
import { toPlayCardData, PLAY_SUBJECTS, type RawPlayComparison } from "@/lib/playFeed";
import { shuffle } from "@/lib/shuffle";
import { PlayFeed } from "@/components/PlayFeed";
import { LeaderboardPanel } from "@/components/LeaderboardPanel";
import { DesktopColumns } from "@/components/desktop/DesktopColumns";
import { PlayRail, type PlayRailProps } from "@/components/play/PlayRail";

export const dynamic = "force-dynamic";

const QUEUE_SIZE = 20;

type Mode = "trivia" | "classic" | "leaderboard";

export default async function PlayPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; subject?: string }>;
}) {
  const { mode: rawMode, subject: rawSubject } = await searchParams;
  const mode: Mode = rawMode === "classic" ? "classic" : rawMode === "leaderboard" ? "leaderboard" : "trivia";
  const subject = rawSubject && rawSubject !== "all" ? rawSubject : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Counted in SQL - a row fetch is capped at 1000 by PostgREST.
  const { data: subjectCounts } = await supabase.rpc("get_trivia_subject_counts");
  const subjectCountMap = new Map((subjectCounts ?? []).map((r) => [r.subject, Number(r.n)]));
  const subjects = PLAY_SUBJECTS.map((s) => ({ ...s, count: subjectCountMap.get(s.slug) ?? 0 })).filter(
    (s) => s.count > 0
  );

  // Desktop rail: your game, top players, subjects.
  const [{ data: allStats }, { data: leaderRows }, { data: rankRows }, { data: me }] = await Promise.all([
    user ? supabase.from("play_stats").select("subject, correct, total").eq("user_id", user.id) : Promise.resolve({ data: [] as { subject: string; correct: number; total: number }[] }),
    supabase.rpc("get_leaderboard", { p_limit: 5 }),
    user ? supabase.rpc("get_user_rank", { p_user_id: user.id }) : Promise.resolve({ data: null }),
    user ? supabase.from("profiles").select("username, current_streak").eq("id", user.id).single() : Promise.resolve({ data: null }),
  ]);
  const myStats = allStats ?? [];
  const overallCorrect = myStats.reduce((sum, s) => sum + s.correct, 0);
  const overallTotal = myStats.reduce((sum, s) => sum + s.total, 0);
  const railProps: PlayRailProps = {
    viewerId: user?.id ?? null,
    score: { correct: overallCorrect, total: overallTotal },
    dayStreak: me?.current_streak ?? 0,
    rank: rankRows?.[0]?.rank_position ? Number(rankRows[0].rank_position) : null,
    leaders: (leaderRows ?? []).map((r) => ({ userId: r.user_id, username: r.username, avatarUrl: r.profile_photo_url ?? r.avatar_url, correct: r.correct, total: r.total })),
    subjects: subjects.map((s) => ({ slug: s.slug, label: s.label, count: s.count })),
  };

  if (mode === "leaderboard") {
    const { data: rows } = await supabase.rpc("get_leaderboard", { p_subject: subject ?? undefined, p_limit: 50 });
    return (
      <DesktopColumns fill="mobile" rail={<PlayRail {...railProps} variant="ranks" />}>
        <LeaderboardPanel
          subject={subject}
          subjects={subjects}
          rows={rows ?? []}
          viewerId={user?.id ?? null}
          viewerUsername={me?.username ?? null}
        />
      </DesktopColumns>
    );
  }

  // Random unanswered questions, picked in SQL so a regular player never
  // runs dry while thousands of questions are still left.
  const { data: queueIds } = await supabase.rpc("get_play_queue", {
    p_mode: mode,
    p_subject: mode === "trivia" ? subject ?? undefined : undefined,
    p_limit: QUEUE_SIZE,
  });
  const ids = (queueIds ?? []).map((r) => r.comparison_id);
  const { data: comparisons } =
    ids.length > 0
      ? await supabase
          .from("comparisons")
          .select("id, prompt, fun_fact, subject, correct_side, comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, vote_count)")
          .in("id", ids)
          .returns<RawPlayComparison[]>()
      : { data: [] as RawPlayComparison[] };

  const queue = shuffle((comparisons ?? []).map(toPlayCardData).filter((c) => c !== null));

  const subjectStat = subject ? myStats.find((s) => s.subject === subject) : null;

  return (
    <DesktopColumns fill="mobile" rail={<PlayRail {...railProps} />}>
    <PlayFeed
      key={`${mode}-${subject ?? "all"}`}
      queue={queue}
      mode={mode}
      subject={subject}
      subjects={subjects}
      score={{
        correct: subjectStat?.correct ?? overallCorrect,
        total: subjectStat?.total ?? overallTotal,
      }}
      isAuthed={!!user}
    />
    </DesktopColumns>
  );
}
