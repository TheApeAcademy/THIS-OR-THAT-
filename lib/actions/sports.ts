"use server";

import { createClient } from "@/lib/supabase/server";
import { checkTextAllowed } from "@/lib/moderateText";

// Sports (0125): predictions on a real match that lock at kickoff and settle
// themselves at full time, plus "Goal of the match" clip face-offs. All of
// it sits behind the 'sports' feature flag until the data feed is paid for.

export interface MatchSummary {
  id: string;
  sport: string;
  league: string | null;
  homeName: string;
  awayName: string;
  homeLogo: string | null;
  awayLogo: string | null;
  kickoffAt: string;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  hasDraw: boolean;
}

type MatchRow = {
  id: string;
  sport: string;
  league: string | null;
  home_name: string;
  away_name: string;
  home_logo: string | null;
  away_logo: string | null;
  kickoff_at: string;
  status: string;
  home_score: number | null;
  away_score: number | null;
  has_draw: boolean;
};

const toSummary = (m: MatchRow): MatchSummary => ({
  id: m.id,
  sport: m.sport,
  league: m.league,
  homeName: m.home_name,
  awayName: m.away_name,
  homeLogo: m.home_logo,
  awayLogo: m.away_logo,
  kickoffAt: m.kickoff_at,
  status: m.status,
  homeScore: m.home_score,
  awayScore: m.away_score,
  hasDraw: m.has_draw,
});

export async function sportsEnabled(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("feature_on", { p_key: "sports" });
  return data === true;
}

// Words in a match link that never name a team.
const LINK_NOISE = new Set(
  (
    "www com co uk org net html htm php aspx amp https http sport sports football soccer basketball nba nfl nhl mlb rugby hockey " +
    "baseball handball volleyball live match matches game games fixture fixtures result results report preview stats " +
    "lineups lineup score scores news en gb us ng fc vs v versus highlights video watch stream event events tv bbc espn " +
    "sky skysports sofascore flashscore fotmob goal livescore premierleague laliga seriea bundesliga ligue league cup"
  ).split(" ")
);

/** Team words from a pasted match link ("…/live/arsenal-v-chelsea" -> "arsenal chelsea"). */
function linkToQuery(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return raw;
  }
  const words = `${url.pathname} ${url.search}`
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 1 && !LINK_NOISE.has(w));
  return [...new Set(words)].slice(0, 8).join(" ");
}

/** Search upcoming games (to predict) or this week's results (Goal of the match). */
export async function searchMatchesAction(q: string, mode: "upcoming" | "recent"): Promise<MatchSummary[]> {
  const supabase = await createClient();
  const query = /^https?:\/\//i.test(q.trim()) ? linkToQuery(q) : q.trim();
  const { data } = await supabase.rpc("search_sports_matches", { p_q: query.slice(0, 120), p_mode: mode, p_limit: 12 });
  return ((data ?? []) as MatchRow[]).map(toSummary);
}

/** Copy a team badge into the creator's own image folder, like any option photo. */
async function rehostLogo(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  src: string | null
): Promise<string | null> {
  if (!src) return null;
  try {
    const u = new URL(src);
    if (u.protocol !== "https:" || !u.hostname.endsWith("api-sports.io")) return null;
    const res = await fetch(u, { signal: AbortSignal.timeout(5000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 1_000_000) return null;
    const ext = type.includes("svg") ? "svg" : type.includes("jpeg") ? "jpg" : "png";
    const path = `${userId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("comparison-images").upload(path, buf, { contentType: type });
    if (error) return null;
    return supabase.storage.from("comparison-images").getPublicUrl(path).data.publicUrl;
  } catch {
    return null;
  }
}

function assertOwnClip(url: string, userId: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("Invalid clip.");
  }
  if (!parsed.hostname.endsWith(".supabase.co") || !parsed.pathname.includes(`/storage/v1/object/public/comparison-media/${userId}/`)) {
    throw new Error("Clip doesn't belong to you.");
  }
}

export interface CreateMatchPostInput {
  matchId: string;
  kind: "predict" | "goal";
  prompt?: string | null;
  isAnonymous?: boolean;
  /** Goal of the match: 2-6 goals, each a short label and a video clip. */
  goals?: { label: string; mediaUrl: string }[];
}

export async function createMatchPostAction(
  input: CreateMatchPostInput
): Promise<{ id?: string; error?: string; existingId?: string }> {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "Log in to post." };
    if (!(await sportsEnabled())) return { error: "Sports isn't switched on yet." };

    const { data: m } = await supabase.from("sports_matches").select("*").eq("id", input.matchId).single();
    if (!m) return { error: "Couldn't find that match." };

    const { data: cat } = await supabase.from("categories").select("id").eq("slug", "sports").maybeSingle();
    const { data: me } = await supabase.from("profiles").select("anonymous_mode").eq("id", user.id).single();
    const isAnonymous = !!(input.isAnonymous || me?.anonymous_mode);
    const typed = input.prompt?.trim().slice(0, 200) || null;

    if (input.kind === "predict") {
      if (m.status !== "scheduled" || new Date(m.kickoff_at).getTime() < Date.now() + 10 * 60_000) {
        return { error: "Picks on this match have already closed." };
      }
      // One prediction per match, so the whole crowd calls it in one place.
      const { data: existing } = await supabase
        .from("comparisons")
        .select("id")
        .eq("match_id", m.id)
        .eq("post_type", "prediction")
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      if (existing) return { error: "This match already has a prediction. Make your call there.", existingId: existing.id };

      const prompt = typed ?? `${m.home_name} vs ${m.away_name}: who wins?`;
      const blocked = await checkTextAllowed(supabase, [prompt]);
      if (blocked) return { error: blocked };

      const [homeImg, awayImg] = await Promise.all([
        rehostLogo(supabase, user.id, m.home_logo),
        rehostLogo(supabase, user.id, m.away_logo),
      ]);

      const { data: c, error } = await supabase
        .from("comparisons")
        .insert({
          creator_id: user.id,
          is_anonymous: isAnonymous,
          category_id: cat?.id ?? null,
          prompt,
          post_type: "prediction",
          expires_at: m.kickoff_at,
          match_id: m.id,
          visibility: "public",
        })
        .select("id")
        .single();
      if (error || !c) return { error: error?.message.includes("row-level security") ? "You've posted a lot today - try again tomorrow." : (error?.message ?? "Couldn't post it.") };

      const options = [
        { side: "a", label: m.home_name.slice(0, 60), image_url: homeImg, match_outcome: "home" },
        ...(m.has_draw ? [{ side: "b", label: "Draw", image_url: null, match_outcome: "draw" }] : []),
        { side: m.has_draw ? "c" : "b", label: m.away_name.slice(0, 60), image_url: awayImg, match_outcome: "away" },
      ];
      const { error: optErr } = await supabase
        .from("comparison_options")
        .insert(options.map((o) => ({ ...o, comparison_id: c.id })));
      if (optErr) {
        await supabase.from("comparisons").delete().eq("id", c.id);
        return { error: "Couldn't set up the picks. Try again." };
      }
      return { id: c.id };
    }

    // Goal of the match
    const goals = (input.goals ?? []).map((g) => ({ label: g.label.trim().slice(0, 60), mediaUrl: g.mediaUrl }));
    if (goals.length < 2 || goals.length > 6) return { error: "Add between 2 and 6 goals." };
    if (goals.some((g) => !g.label)) return { error: "Give every goal a name, like \"Saka 34'\"." };
    if (new Set(goals.map((g) => g.label.toLowerCase())).size !== goals.length) return { error: "Each goal needs a different name." };
    goals.forEach((g) => assertOwnClip(g.mediaUrl, user.id));
    if (m.status !== "finished") return { error: "Goal of the match opens once the game has finished." };

    const score = m.home_score !== null && m.away_score !== null ? ` ${m.home_score}-${m.away_score} ` : " vs ";
    const prompt = typed ?? `Goal of the match: ${m.home_name}${score}${m.away_name}`.slice(0, 200);
    const blocked = await checkTextAllowed(supabase, [prompt, ...goals.map((g) => g.label)]);
    if (blocked) return { error: blocked };

    const { data: c, error } = await supabase
      .from("comparisons")
      .insert({
        creator_id: user.id,
        is_anonymous: isAnonymous,
        category_id: cat?.id ?? null,
        prompt,
        post_type: goals.length > 2 ? "multi_choice" : "this_or_that",
        expires_at: new Date(Date.now() + 48 * 3600_000).toISOString(),
        match_id: m.id,
        visibility: "public",
      })
      .select("id")
      .single();
    if (error || !c) return { error: error?.message.includes("row-level security") ? "You've posted a lot today - try again tomorrow." : (error?.message ?? "Couldn't post it.") };

    const { error: optErr } = await supabase.from("comparison_options").insert(
      goals.map((g, i) => ({
        comparison_id: c.id,
        side: "abcdef"[i],
        label: g.label,
        media_url: g.mediaUrl,
        media_type: "video",
      }))
    );
    if (optErr) {
      await supabase.from("comparisons").delete().eq("id", c.id);
      return { error: "Couldn't add the clips. Try again." };
    }
    return { id: c.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Something went wrong." };
  }
}
