"use server";

import { createClient } from "@/lib/supabase/server";

// "Your call": after voting on a timed poll, before seeing the split, guess
// which option the crowd will back. Settled when the poll closes (0114).
// The database only accepts it within 2 minutes of the vote.
export async function makeCallAction(comparisonId: string, optionId: string): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Log in to make a call." };
  const { error } = await supabase.from("crowd_calls").insert({ user_id: user.id, comparison_id: comparisonId, option_id: optionId });
  if (error) return { error: error.code === "23505" ? "You already made your call." : "Couldn't save your call." };
  return {};
}

export interface RevealData {
  id: string;
  comparisonId: string;
  kind: "called" | "missed" | "majority" | "minority" | "tie" | "creator" | "predicted" | "mispredicted" | "void";
  heading: string;
  points: number | null;
  myLabel: string | null;
  calledLabel: string | null;
  winnerLabel: string | null;
  myOptionId: string | null;
  myPct: number | null;
  winnerPct: number | null;
  totalVotes: number;
  streak: number | null;
  options: { id: string; label: string; pct: number }[];
  /** Share of the viewer's settled stances that were minority, for the Contrarian line. */
  underdogPct: number | null;
  callRate: number | null;
}

interface RevealRow {
  id: string;
  comparison_id: string;
  kind: RevealData["kind"];
  my_option_id: string | null;
  called_option_id: string | null;
  winner_option_id: string | null;
  my_pct: number | null;
  winner_pct: number | null;
  total_votes: number;
  streak: number | null;
  points: number | null;
  comparisons: { prompt: string | null; comparison_options: { id: string; side: string; label: string; vote_count: number }[] } | null;
}

/** Results the viewer hasn't seen yet, newest first (max 3 per visit). */
export async function getUnseenRevealsAction(): Promise<RevealData[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("result_reveals")
    .select(
      "id, comparison_id, kind, my_option_id, called_option_id, winner_option_id, my_pct, winner_pct, total_votes, streak, points, comparisons(prompt, comparison_options!comparison_options_comparison_id_fkey(id, side, label, vote_count))"
    )
    .eq("user_id", user.id)
    .is("seen_at", null)
    .gt("created_at", new Date(Date.now() - 14 * 86400_000).toISOString())
    .order("created_at", { ascending: false })
    .limit(3)
    .returns<RevealRow[]>();
  if (!data?.length) return [];

  const [{ data: stances }, { data: me }] = await Promise.all([
    supabase.from("result_reveals").select("kind").eq("user_id", user.id).in("kind", ["majority", "minority"]).limit(500),
    supabase.from("profiles").select("calls_total, calls_correct").eq("id", user.id).single(),
  ]);
  const minority = (stances ?? []).filter((s) => s.kind === "minority").length;
  const underdogPct = stances && stances.length >= 3 ? Math.round((minority / stances.length) * 100) : null;
  const callRate = me && me.calls_total >= 3 ? Math.round((me.calls_correct / me.calls_total) * 100) : null;

  return data.map((r) => {
    const opts = [...(r.comparisons?.comparison_options ?? [])].sort((a, b) => a.side.localeCompare(b.side));
    const total = opts.reduce((s, o) => s + o.vote_count, 0);
    const label = (id: string | null) => opts.find((o) => o.id === id)?.label ?? null;
    return {
      id: r.id,
      comparisonId: r.comparison_id,
      kind: r.kind,
      heading: r.comparisons?.prompt || opts.map((o) => o.label).join(" or "),
      myLabel: label(r.my_option_id),
      calledLabel: label(r.called_option_id),
      winnerLabel: label(r.winner_option_id),
      myOptionId: r.my_option_id,
      myPct: r.my_pct,
      winnerPct: r.winner_pct,
      totalVotes: r.total_votes,
      streak: r.streak,
      points: r.points,
      options: opts.map((o) => ({ id: o.id, label: o.label, pct: total > 0 ? Math.round((o.vote_count / total) * 100) : 0 })),
      underdogPct,
      callRate,
    };
  });
}

export async function markRevealsSeenAction(ids: string[]): Promise<void> {
  if (!ids.length) return;
  const supabase = await createClient();
  await supabase.rpc("mark_reveals_seen", { p_ids: ids });
}
