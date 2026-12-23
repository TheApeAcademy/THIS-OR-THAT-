import { createClient } from "npm:@supabase/supabase-js@2";

// Sports feed (API-Sports, one key for every sport below).
//   mode "fixtures": the next 8 days of games for every sport, every league.
//   mode "results":  re-reads the days that still have a linked prediction
//                    waiting on a final score. The settle job (pg_cron, every
//                    minute) then settles those predictions from the scores.
//
// Dormant until SPORTS_API_KEY is set as a function secret; the cron jobs
// that call this only run while the 'sports' feature flag is on.
//
// Callers: the scheduled jobs (x-push-secret) or an admin (JWT).

interface SportConf {
  sport: string;
  base: string;
  path: string;
  hasDraw: boolean;
}

const SPORTS: SportConf[] = [
  { sport: "football", base: "https://v3.football.api-sports.io", path: "/fixtures", hasDraw: true },
  { sport: "basketball", base: "https://v1.basketball.api-sports.io", path: "/games", hasDraw: false },
  { sport: "american-football", base: "https://v1.american-football.api-sports.io", path: "/games", hasDraw: false },
  { sport: "hockey", base: "https://v1.hockey.api-sports.io", path: "/games", hasDraw: false },
  { sport: "baseball", base: "https://v1.baseball.api-sports.io", path: "/games", hasDraw: false },
  { sport: "rugby", base: "https://v1.rugby.api-sports.io", path: "/games", hasDraw: true },
  { sport: "handball", base: "https://v1.handball.api-sports.io", path: "/games", hasDraw: true },
  { sport: "volleyball", base: "https://v1.volleyball.api-sports.io", path: "/games", hasDraw: false },
];

const FINISHED = new Set(["FT", "AET", "PEN", "AOT", "AP"]);
const VOID = new Set(["PST", "POST", "CANC", "ABD", "AWD", "WO"]);
const UPCOMING = new Set(["NS", "TBD"]);

interface Row {
  provider: string;
  provider_ref: string;
  sport: string;
  league: string | null;
  country: string | null;
  home_name: string;
  away_name: string;
  home_logo: string | null;
  away_logo: string | null;
  kickoff_at: string;
  status: "scheduled" | "live" | "finished" | "void";
  home_score: number | null;
  away_score: number | null;
  winner: "home" | "away" | "draw" | null;
  has_draw: boolean;
  updated_at: string;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

// deno-lint-ignore no-explicit-any
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;

function score(v: Any): number | null {
  if (typeof v === "number") return v;
  if (v && typeof v.total === "number") return v.total;
  return null;
}

function normalize(conf: SportConf, item: Any): Row | null {
  // Three response shapes: football (fixture/goals), NFL (game/scores.total),
  // and the rest (flat id/date/status/scores).
  const core = item.fixture ?? item.game ?? item;
  const id = core?.id;
  const home = item.teams?.home;
  const away = item.teams?.away;
  if (!id || !home?.name || !away?.name) return null;

  let kickoff: string | null = null;
  if (typeof core.timestamp === "number") kickoff = new Date(core.timestamp * 1000).toISOString();
  else if (typeof core.date === "string") kickoff = new Date(core.date).toISOString();
  else if (core.date?.timestamp) kickoff = new Date(core.date.timestamp * 1000).toISOString();
  if (!kickoff || Number.isNaN(Date.parse(kickoff))) return null;

  const short: string = core.status?.short ?? "";
  const status: Row["status"] = FINISHED.has(short) ? "finished" : VOID.has(short) ? "void" : UPCOMING.has(short) ? "scheduled" : "live";

  const hs = item.goals ? score(item.goals.home) : score(item.scores?.home);
  const as = item.goals ? score(item.goals.away) : score(item.scores?.away);

  let winner: Row["winner"] = null;
  if (status === "finished") {
    if (home.winner === true) winner = "home";
    else if (away.winner === true) winner = "away";
    else if (hs !== null && as !== null) winner = hs > as ? "home" : as > hs ? "away" : "draw";
  }

  return {
    provider: "api-sports",
    provider_ref: String(id),
    sport: conf.sport,
    league: item.league?.name ?? null,
    country: item.league?.country ?? item.country?.name ?? null,
    home_name: String(home.name).slice(0, 60),
    away_name: String(away.name).slice(0, 60),
    home_logo: home.logo ?? null,
    away_logo: away.logo ?? null,
    kickoff_at: kickoff,
    status,
    home_score: hs,
    away_score: as,
    // A finished game with no winner and no draw option can't settle: void.
    winner: winner === "draw" && !conf.hasDraw ? null : winner,
    has_draw: conf.hasDraw,
    updated_at: new Date().toISOString(),
  };
}

async function fetchDay(conf: SportConf, date: string, key: string): Promise<Row[]> {
  const res = await fetch(`${conf.base}${conf.path}?date=${date}`, { headers: { "x-apisports-key": key } });
  if (!res.ok) throw new Error(`${conf.sport} ${date}: HTTP ${res.status}`);
  const body = await res.json();
  const errs = body?.errors;
  if (errs && (Array.isArray(errs) ? errs.length : Object.keys(errs).length)) {
    throw new Error(`${conf.sport} ${date}: ${JSON.stringify(errs).slice(0, 200)}`);
  }
  return ((body?.response ?? []) as Any[]).map((i) => normalize(conf, i)).filter((r): r is Row => !!r).map((r) => {
    // Finished with no usable winner (a tie in a sport without draws) -> void.
    if (r.status === "finished" && !r.winner) r.status = "void";
    return r;
  });
}

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

Deno.serve(async (req: Request) => {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const secretHeader = req.headers.get("x-push-secret");
    if (secretHeader) {
      const { data: cfgRows } = await admin.rpc("get_push_config");
      const secret = (cfgRows as { secret: string }[] | null)?.[0]?.secret;
      if (!secret || secretHeader !== secret) return json({ error: "Forbidden" }, 403);
    } else {
      const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
      if (!jwt) return json({ error: "Missing Authorization header" }, 401);
      const { data: who } = await admin.auth.getUser(jwt);
      if (!who?.user) return json({ error: "Not authenticated" }, 401);
      const { data: profile } = await admin.from("profiles").select("is_admin").eq("id", who.user.id).single();
      if (!profile?.is_admin) return json({ error: "Admin only." }, 403);
    }

    const key = Deno.env.get("SPORTS_API_KEY");
    if (!key) return json({ dormant: true, note: "SPORTS_API_KEY is not set." });

    const body = (await req.json().catch(() => ({}))) as { mode?: string; sports?: string[] };
    const confs = SPORTS.filter((s) => !body.sports?.length || body.sports.includes(s.sport));

    // Which (sport, date) pairs to read.
    const jobs: { conf: SportConf; date: string }[] = [];
    if (body.mode === "results") {
      const { data: waiting } = await admin
        .from("comparisons")
        .select("sports_matches!inner(sport, kickoff_at, status)")
        .eq("post_type", "prediction")
        .is("settled_at", null)
        .not("match_id", "is", null)
        .lt("expires_at", new Date().toISOString())
        .limit(500);
      const seen = new Set<string>();
      for (const w of (waiting ?? []) as Any[]) {
        const m = w.sports_matches;
        if (!m || (m.status !== "scheduled" && m.status !== "live")) continue;
        const k = `${m.sport}|${String(m.kickoff_at).slice(0, 10)}`;
        if (seen.has(k)) continue;
        seen.add(k);
        const conf = confs.find((c) => c.sport === m.sport);
        if (conf) jobs.push({ conf, date: String(m.kickoff_at).slice(0, 10) });
      }
    } else {
      for (const conf of confs) for (let d = 0; d < 8; d++) jobs.push({ conf, date: day(d) });
    }

    let saved = 0;
    const errors: string[] = [];
    for (const j of jobs) {
      try {
        const rows = await fetchDay(j.conf, j.date, key);
        for (let i = 0; i < rows.length; i += 500) {
          const { error } = await admin
            .from("sports_matches")
            .upsert(rows.slice(i, i + 500), { onConflict: "provider,sport,provider_ref" });
          if (error) throw new Error(error.message);
        }
        saved += rows.length;
      } catch (e) {
        errors.push(e instanceof Error ? e.message : String(e));
      }
    }
    return json({ mode: body.mode ?? "fixtures", requests: jobs.length, saved, errors: errors.slice(0, 10) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
