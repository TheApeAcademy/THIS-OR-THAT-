import { createClient } from "@/lib/supabase/server";
import { formatTimeLeft } from "@/lib/countdown";
import { RightRailView, compact } from "@/components/desktop/RightRailView";

// Desktop v2 (design, section 01): the right rail beside the feed from 1280px.
// Search, your week, trending, a live bracket and people to follow.
function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 864e5).toISOString();
}

export async function RightRail() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const weekAgo = isoDaysAgo(7);
  const [{ data: me }, { data: trendIds }, { data: bracket }, { data: following }, { data: dnaRow }, { data: cats }, { data: ending }, weekVotes, { data: rankRows }] = await Promise.all([
    user
      ? supabase.from("profiles").select("current_streak, predict_points").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.rpc("get_trending_comparisons", { p_limit: 4 }),
    supabase.from("brackets").select("id, title, size").eq("status", "live").order("created_at", { ascending: false }).limit(1).maybeSingle(),
    user ? supabase.from("follows").select("followee_id").eq("follower_id", user.id).limit(500) : Promise.resolve({ data: [] }),
    user ? supabase.from("preference_dna").select("breakdown").eq("user_id", user.id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from("categories").select("slug, label"),
    supabase
      .from("comparisons")
      .select("id, prompt, expires_at, comparison_options(image_url, side)")
      .eq("status", "active")
      .gt("expires_at", new Date().toISOString())
      .order("expires_at", { ascending: true })
      .limit(3),
    user
      ? supabase.from("votes").select("comparison_id", { count: "exact", head: true }).eq("user_id", user.id).gte("created_at", weekAgo).then((r) => r.count ?? 0)
      : Promise.resolve(0),
    user ? supabase.rpc("get_user_rank", { p_user_id: user.id }) : Promise.resolve({ data: null }),
  ]);

  // S1-Feed rail (Claude Design): Your DNA, Ending soon, This week.
  const catLabel = new Map((cats ?? []).map((c) => [c.slug, c.label]));
  const breakdown = ((dnaRow?.breakdown ?? {}) as Record<string, { pct: number; votes: number }>);
  const dna = Object.entries(breakdown)
    .map(([slug, v]) => ({ label: catLabel.get(slug) ?? slug, pct: Math.round(v.pct) }))
    .filter((r) => r.pct > 0)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 3);
  const triviaRank = (rankRows as { rank_position: number }[] | null)?.[0]?.rank_position ?? null;

  const ids = (trendIds ?? []).map((r) => r.comparison_id);
  const followed = new Set((following ?? []).map((f) => f.followee_id));
  if (user) followed.add(user.id);

  const [{ data: trending }, rank, { data: people }, match] = await Promise.all([
    ids.length
      ? supabase.from("comparisons").select("id, prompt, heat, vote_count").in("id", ids)
      : Promise.resolve({ data: [] as { id: string; prompt: string | null; heat: number; vote_count: number }[] }),
    me && me.predict_points > 0
      ? supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .gt("predict_points", me.predict_points)
          .then((r) => (r.count ?? 0) + 1)
      : Promise.resolve(null),
    supabase
      .from("profiles")
      .select("id, username, avatar_url, profile_photo_url, bio, follower_count")
      .eq("suggest_to_others", true)
      .eq("is_seed_account", false)
      .is("deactivated_at", null)
      .order("follower_count", { ascending: false })
      .limit(12),
    bracket
      ? supabase
          .from("comparisons")
          .select("id, expires_at, type_meta, comparison_options(label, side, vote_count)")
          .eq("bracket_id", bracket.id)
          .is("final_result_notified_at", null)
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle()
          .then((r) => r.data)
      : Promise.resolve(null),
  ]);

  const trend = ids
    .map((id) => (trending ?? []).find((t) => t.id === id))
    .filter((t): t is NonNullable<typeof t> => !!t && !!t.prompt);
  const maxHeat = Math.max(1, ...trend.map((t) => t.heat));
  const suggestions = (people ?? []).filter((p) => !followed.has(p.id)).slice(0, 2);

  // Blind voting: the match split only shows once you've voted on it.
  const votedOnMatch =
    !!user && !!match && !!(await supabase.from("votes").select("option_id").eq("comparison_id", match.id).eq("user_id", user.id).maybeSingle()).data;

  const meta = (match?.type_meta ?? {}) as { roundName?: string; match?: number; matchesInRound?: number; seeds?: number[] };
  const sides = [...(match?.comparison_options ?? [])].sort((a, b) => a.side.localeCompare(b.side));
  const left = match?.expires_at ? formatTimeLeft(match.expires_at) : null;

  return (
    <RightRailView
      signedIn={!!user}
      viewerId={user?.id ?? null}
      stats={me ? { streak: me.current_streak ?? 0, points: me.predict_points ?? 0, rank } : null}
      trend={trend.map((t) => ({ id: t.id, prompt: t.prompt ?? "", heat: Math.round((t.heat / maxHeat) * 100), votes: t.vote_count }))}
      bracket={
        bracket && match && sides.length === 2
          ? {
              id: bracket.id,
              matchId: match.id,
              revealed: votedOnMatch,
              line: [bracket.title, meta.roundName, meta.matchesInRound && meta.matchesInRound > 1 ? `${meta.match} of ${meta.matchesInRound}` : null, left?.replace(/ left$/, "")]
                .filter(Boolean)
                .join(" · "),
              sides: sides.map((o, i) => ({ seed: meta.seeds?.[i] ?? null, label: o.label, votes: o.vote_count })),
            }
          : null
      }
      dna={dna}
      ending={(ending ?? [])
        .filter((c) => c.prompt && c.expires_at)
        .map((c) => ({
          id: c.id,
          prompt: c.prompt ?? "",
          left: (formatTimeLeft(c.expires_at!) ?? "").replace(/ left$/, ""),
          image: [...(c.comparison_options ?? [])].sort((a, b) => a.side.localeCompare(b.side)).find((o) => o.image_url)?.image_url ?? null,
        }))}
      week={user ? { votes: weekVotes, streak: me?.current_streak ?? 0, trivia: triviaRank ? Number(triviaRank) : null } : null}
      people={suggestions.map((p) => ({ id: p.id, username: p.username, avatarUrl: p.profile_photo_url ?? p.avatar_url, line: p.bio || `${compact(p.follower_count)} followers` }))}
    />
  );
}

