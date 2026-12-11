"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clsx } from "clsx";
import { Button } from "@/components/ui/Button";
import { Toggle } from "@/components/ui/Toggle";
import { createMatchPostAction, searchMatchesAction, type MatchSummary } from "@/lib/actions/sports";
import { MAX_CLIP_BYTES, MAX_CLIP_SECONDS, clipDuration, uploadClip } from "@/lib/clipUpload";
import { track } from "@/lib/analytics";

// Sports in Create: pick a real game (search a team or paste a match link).
// Upcoming game -> a prediction that locks at kickoff and settles itself.
// Finished game -> Goal of the match, a face-off of goal clips.

const kicker = "font-mono text-[10.5px] font-medium uppercase tracking-[0.12em]";

function when(iso: string) {
  return new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function Badge({ src, name }: { src: string | null; name: string }) {
  return src ? (
    // Team badges come straight from the data feed until the post is made.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" className="h-7 w-7 shrink-0 object-contain" loading="lazy" />
  ) : (
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface text-[11px] font-semibold text-text-secondary">
      {name.slice(0, 2).toUpperCase()}
    </span>
  );
}

function MatchRow({ m, onPick, active }: { m: MatchSummary; onPick?: () => void; active?: boolean }) {
  const finished = m.status === "finished";
  return (
    <button
      type="button"
      onClick={onPick}
      disabled={!onPick}
      className={clsx(
        "tap-scale w-full rounded-[18px] border p-3 text-left",
        active ? "border-accent bg-accent/10" : "border-border bg-surface-raised"
      )}
    >
      <p className={clsx(kicker, "text-text-muted")}>
        {[m.league, finished ? "Full time" : when(m.kickoffAt)].filter(Boolean).join(" · ")}
      </p>
      <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <Badge src={m.homeLogo} name={m.homeName} />
          <span className="truncate text-[15px] font-semibold text-text-primary">{m.homeName}</span>
        </span>
        <span className="text-[13px] font-semibold text-text-secondary">
          {finished && m.homeScore !== null ? `${m.homeScore} - ${m.awayScore}` : "vs"}
        </span>
        <span className="flex min-w-0 items-center justify-end gap-2">
          <span className="truncate text-right text-[15px] font-semibold text-text-primary">{m.awayName}</span>
          <Badge src={m.awayLogo} name={m.awayName} />
        </span>
      </div>
    </button>
  );
}

interface GoalDraft {
  key: number;
  label: string;
  file: File | null;
  error: string | null;
}

export function CreateMatchForm({ anonymousMode = false }: { anonymousMode?: boolean }) {
  const router = useRouter();
  const [kind, setKind] = useState<"predict" | "goal">("predict");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MatchSummary[] | null>(null);
  const [match, setMatch] = useState<MatchSummary | null>(null);
  const [prompt, setPrompt] = useState("");
  const [isAnonymous, setIsAnonymous] = useState(anonymousMode);
  const [goals, setGoals] = useState<GoalDraft[]>([
    { key: 1, label: "", file: null, error: null },
    { key: 2, label: "", file: null, error: null },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);
  const latest = useRef("");

  useEffect(() => {
    const key = `${kind}|${query.trim()}`;
    latest.current = key;
    const t = setTimeout(() => {
      searchMatchesAction(query, kind === "predict" ? "upcoming" : "recent").then((found) => {
        if (latest.current === key) setResults(found);
      });
    }, 250);
    return () => clearTimeout(t);
  }, [query, kind]);

  const switchKind = (k: "predict" | "goal") => {
    setKind(k);
    setMatch(null);
    setResults(null);
    setError(null);
    setExistingId(null);
  };

  const setGoal = (key: number, patch: Partial<GoalDraft>) => setGoals((prev) => prev.map((g) => (g.key === key ? { ...g, ...patch } : g)));

  const pickClip = async (key: number, f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("video/")) return setGoal(key, { error: "Goals need a video clip.", file: null });
    if (f.size > MAX_CLIP_BYTES) return setGoal(key, { error: "Clips can be up to 20 MB.", file: null });
    const secs = await clipDuration(f);
    if (Number.isFinite(secs) && secs > MAX_CLIP_SECONDS + 0.5) {
      return setGoal(key, { error: `Keep it to ${MAX_CLIP_SECONDS} seconds (that one's ${Math.round(secs)}s).`, file: null });
    }
    setGoal(key, { file: f, error: null });
  };

  const goalsReady = goals.length >= 2 && goals.every((g) => g.label.trim() && g.file);
  const canPost = !!match && !submitting && (kind === "predict" || goalsReady);

  const post = async () => {
    if (!match) return;
    setSubmitting(true);
    setError(null);
    setExistingId(null);
    try {
      const uploaded =
        kind === "goal"
          ? await Promise.all(goals.map(async (g) => ({ label: g.label.trim(), mediaUrl: await uploadClip(g.file as File) })))
          : undefined;
      const r = await createMatchPostAction({ matchId: match.id, kind, prompt: prompt.trim() || null, isAnonymous, goals: uploaded });
      if (r.error || !r.id) {
        setError(r.error ?? "Couldn't post it.");
        setExistingId(r.existingId ?? null);
        setSubmitting(false);
        return;
      }
      track("debate_created");
      router.push(`/comparison/${r.id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-raised p-1">
        {(
          [
            ["predict", "Predict a game"],
            ["goal", "Goal of the match"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => switchKind(k)}
            className={clsx(
              "tap-scale rounded-full py-2 text-[14px] font-semibold",
              kind === k ? "bg-text-primary text-background" : "text-text-secondary"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {match ? (
        <div className="space-y-2">
          <MatchRow m={match} active />
          <button type="button" onClick={() => setMatch(null)} className="tap-scale text-[13px] font-medium text-text-secondary">
            Change game
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a team or paste a match link"
            className="w-full rounded-full border border-border bg-surface px-4 py-3 text-[15px] text-text-primary outline-none focus:border-accent"
          />
          <p className="px-1 text-[12px] text-text-muted">
            {kind === "predict" ? "Games in the next 30 days." : "Games that finished in the last 7 days."} Links from BBC Sport,
            ESPN, Sky Sports, FotMob and most score sites work.
          </p>
          <div className="space-y-2">
            {results && results.length > 0 && (
              <p className={clsx(kicker, "px-1 pt-1 text-text-muted")}>{query.trim() ? "Matching games" : "Coming up"}</p>
            )}
            {results === null ? (
              <p className="py-6 text-center text-[13px] text-text-muted">Loading games…</p>
            ) : results.length === 0 ? (
              <p className="py-6 text-center text-[13px] text-text-muted">No games found. Try the team&apos;s name.</p>
            ) : (
              results.map((m) => <MatchRow key={m.id} m={m} onPick={() => setMatch(m)} />)
            )}
          </div>
        </div>
      )}

      {match && (
        <>
          <input
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            maxLength={200}
            placeholder={
              kind === "predict"
                ? `${match.homeName} vs ${match.awayName}: who wins?`
                : `Goal of the match: ${match.homeName} vs ${match.awayName}`
            }
            className="w-full rounded-md border border-border bg-surface px-3 py-2.5 text-text-primary outline-none focus:border-accent"
          />

          {kind === "predict" ? (
            <div className="rounded-[18px] bg-surface-raised p-4">
              <p className={clsx(kicker, "text-accent")}>The picks</p>
              <div className="mt-2 flex gap-2">
                {[
                  { l: match.homeName, logo: match.homeLogo },
                  ...(match.hasDraw ? [{ l: "Draw", logo: null as string | null, draw: true }] : []),
                  { l: match.awayName, logo: match.awayLogo },
                ].map((o) => (
                  <span
                    key={o.l}
                    className="flex min-w-0 flex-1 flex-col items-center gap-2 rounded-2xl border border-border bg-background px-2 py-3.5"
                  >
                    {"draw" in o ? (
                      <span aria-hidden className="h-7 w-7 rounded-full border-[1.5px] border-dashed border-border-strong" />
                    ) : (
                      <Badge src={o.logo} name={o.l} />
                    )}
                    <span className="w-full truncate text-center text-[14px] font-semibold text-text-primary">{o.l}</span>
                  </span>
                ))}
              </div>
              <div className="mt-3.5 flex items-start gap-2.5">
                <span aria-hidden className="text-accent">◔</span>
                <p className="text-[13px] leading-snug text-text-secondary">
                  <b className="font-semibold text-text-primary">Picks lock at kickoff</b>, {when(match.kickoffAt)}. At full time it
                  settles itself: points, streaks and &ldquo;you called it&rdquo; land on their own.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[13px] text-text-secondary">Add 2 to 6 goals, each a video clip up to {MAX_CLIP_SECONDS} seconds.</p>
              {goals.map((g, i) => (
                <div key={g.key} className="space-y-2 rounded-[18px] border border-border bg-surface-raised p-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-text-muted">0{i + 1}</span>
                    <input
                      value={g.label}
                      onChange={(e) => setGoal(g.key, { label: e.target.value })}
                      maxLength={60}
                      placeholder={`Goal ${i + 1}, e.g. "Saka 34'"`}
                      className="min-w-0 flex-1 rounded-md border border-border bg-surface px-3 py-2 text-[14px] text-text-primary outline-none focus:border-accent"
                    />
                    {goals.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setGoals((prev) => prev.filter((x) => x.key !== g.key))}
                        className="tap-scale text-[12px] font-medium text-danger"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <label className="tap-scale flex cursor-pointer items-center justify-center rounded-full border border-dashed border-border py-2 text-[13px] font-semibold text-accent">
                    {g.file ? `Clip: ${g.file.name} · Replace` : "+ Add the clip"}
                    <input type="file" accept="video/*" className="hidden" onChange={(e) => pickClip(g.key, e.target.files?.[0])} />
                  </label>
                  {g.error && <p className="text-[12px] text-danger">{g.error}</p>}
                </div>
              ))}
              <div className="flex gap-2.5 rounded-2xl border border-danger/30 bg-danger/[0.08] px-3.5 py-3">
                <span aria-hidden className="text-danger">©</span>
                <p className="text-[12.5px] leading-snug text-text-secondary">
                  <b className="font-semibold text-text-primary">Your own clips only.</b> Film it yourself or have the right to share
                  it. TV and broadcast footage gets taken down.
                </p>
              </div>
              {goals.length < 6 && (
                <button
                  type="button"
                  onClick={() => setGoals((prev) => [...prev, { key: Math.max(...prev.map((x) => x.key)) + 1, label: "", file: null, error: null }])}
                  className="tap-scale text-[13px] font-semibold text-accent"
                >
                  + Add another goal
                </button>
              )}
            </div>
          )}

          <Toggle checked={isAnonymous} onChange={setIsAnonymous} label="Post anonymously" />
        </>
      )}

      {error && (
        <p className="text-sm text-danger">
          {error}{" "}
          {existingId && (
            <button type="button" onClick={() => router.push(`/comparison/${existingId}`)} className="font-semibold underline">
              Go to it
            </button>
          )}
        </p>
      )}

      <Button className="w-full" disabled={!canPost} onClick={post}>
        {submitting ? "Posting…" : kind === "predict" ? "Post prediction" : "Post Goal of the match"}
      </Button>
    </div>
  );
}
