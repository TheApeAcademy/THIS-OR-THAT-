import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getPredictionLeaderboard } from "@/lib/actions/predictions";
import { Avatar } from "@/components/ui/Avatar";

export const dynamic = "force-dynamic";

export const metadata = { title: "Who sees it coming? · Predictions" };

// Prediction leaderboard (Debate Types, section 05): points for every right
// call, more for calling an upset. Streaks reset on a miss.
export default async function PredictionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/predictions");

  const [rows, { data: me }] = await Promise.all([
    getPredictionLeaderboard(50),
    supabase
      .from("profiles")
      .select("username, predict_points, predict_streak, predict_best_streak, predict_total, predict_correct")
      .eq("id", user.id)
      .single(),
  ]);
  const myRank = rows.findIndex((r) => r.userId === user.id);
  const accuracy = me && me.predict_total > 0 ? Math.round((me.predict_correct / me.predict_total) * 100) : null;
  const kicker = "font-mono text-[11px] uppercase tracking-[0.12em]";

  return (
    <div className="mx-auto max-w-md px-4 pb-10 pt-4">
      <p className={`${kicker} text-accent`}>Predictions</p>
      <h1 className="mt-1 text-[34px] font-semibold leading-[1.02] tracking-[-0.035em] text-text-primary">
        Who sees it <span className="serif-or">coming?</span>
      </h1>
      <p className="mt-2 text-[14px] text-text-secondary">
        Pick before it locks. 100 points for a right call, up to 100 more the fewer people saw it coming.
      </p>

      <div className="mt-5 grid grid-cols-3 gap-2">
        {[
          { k: "Your points", v: (me?.predict_points ?? 0).toLocaleString("en") },
          { k: "Accuracy", v: accuracy === null ? "–" : `${accuracy}%` },
          { k: "Streak", v: `${me?.predict_streak ?? 0}${(me?.predict_streak ?? 0) > 1 ? "🔥" : ""}` },
        ].map((t) => (
          <div key={t.k} className="rounded-[18px] bg-surface-raised px-3 py-3">
            <p className={`${kicker} text-text-muted`}>{t.k}</p>
            <p className="mt-1 text-[22px] font-semibold text-text-primary">{t.v}</p>
          </div>
        ))}
      </div>

      <p className={`${kicker} mb-2 mt-7 text-text-muted`}>Top callers</p>
      {rows.length === 0 ? (
        <div className="rounded-[22px] bg-surface-raised p-5">
          <p className="text-[17px] font-semibold text-text-primary">No predictions settled yet</p>
          <p className="mt-1 text-[14px] text-text-secondary">Be first on the board.</p>
          <Link href="/create" className="tap-scale mt-3 flex h-11 items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-white">
            Post a prediction
          </Link>
        </div>
      ) : (
        <ol className="divide-y divide-border overflow-hidden rounded-[22px] bg-surface-raised">
          {rows.map((r, i) => (
            <li key={r.userId} className={`flex items-center gap-3 px-4 py-3 ${r.userId === user.id ? "bg-accent/10" : ""}`}>
              <span className="w-6 text-center font-mono text-[13px] text-text-muted">{i + 1}</span>
              <Avatar src={r.avatarUrl} name={r.username} size={36} />
              <div className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-text-primary">
                  {r.userId === user.id ? "You" : r.username}
                </span>
                <span className="block text-[12.5px] text-text-secondary">
                  {r.accuracy}% · {r.total} called{r.streak > 1 ? ` · ${r.streak}🔥` : ""}
                </span>
              </div>
              <span className="font-mono text-[15px] font-medium text-text-primary">{r.points.toLocaleString("en")}</span>
            </li>
          ))}
        </ol>
      )}
      {myRank === -1 && (me?.predict_total ?? 0) > 0 && (
        <p className="mt-3 text-center text-[13px] text-text-secondary">You&apos;re outside the top 50. Keep calling.</p>
      )}
    </div>
  );
}
