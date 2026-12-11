"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { PlayModeTabs } from "@/components/PlayFeed";

interface LeaderboardRow {
  user_id: string;
  username: string;
  display_name: string | null;
  avatar_url: string | null;
  profile_photo_url: string | null;
  correct: number;
  total: number;
}

interface PlaySubject {
  slug: string;
  label: string;
  emoji: string;
  count: number;
}

export function LeaderboardPanel({
  subject,
  subjects,
  rows,
  viewerId,
  viewerUsername,
}: {
  subject: string | null;
  subjects: PlaySubject[];
  rows: LeaderboardRow[];
  viewerId: string | null;
  viewerUsername: string | null;
}) {
  const router = useRouter();

  const goSubject = (s: string | null) =>
    router.push(s ? `/play?mode=leaderboard&subject=${s}` : "/play?mode=leaderboard");

  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);
  const meIndex = rows.findIndex((r) => r.user_id === viewerId);
  // Order the podium #2, #1, #3 so the winner stands in the middle.
  const podiumOrder = [podium[1], podium[0], podium[2]].filter(Boolean) as LeaderboardRow[];
  const podiumStyle = (rank: number) =>
    rank === 0
      ? "h-[236px] bg-accent text-white"
      : rank === 1
        ? "h-[176px] bg-surface text-text-primary"
        : "h-[146px] bg-this text-this-contrast";

  return (
    <div className="mx-auto flex h-full max-w-md flex-col gap-4 px-4" style={{ paddingTop: "calc(var(--safe-top) + 12px)" }}>
      <div className="flex shrink-0 items-center justify-between gap-2">
        <PlayModeTabs mode="leaderboard" subject={subject} />
        <select
          aria-label="Subject"
          value={subject ?? ""}
          onChange={(e) => goSubject(e.target.value || null)}
          className="max-w-[140px] appearance-none bg-transparent text-right text-[13px] text-text-secondary outline-none"
        >
          <option value="">All subjects ▾</option>
          {subjects.map((s) => (
            <option key={s.slug} value={s.slug}>
              {s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto pb-6">
        {rows.length === 0 ? (
          <p className="mt-10 text-center text-sm text-text-secondary">
            No scores yet for this {subject ? "subject" : "leaderboard"} - be the first to answer some trivia.
          </p>
        ) : (
          <>
            <div className="flex items-end gap-1.5">
              {podiumOrder.map((row) => {
                const rank = rows.indexOf(row);
                return (
                  <div
                    key={row.user_id}
                    className={clsx(
                      "flex flex-1 flex-col justify-between rounded-[18px] p-3",
                      podiumStyle(rank),
                      rank === 1 && "border border-border"
                    )}
                  >
                    <span className="font-mono text-[12px] font-medium">#{rank + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-semibold">{row.username}</span>
                      <span className="block font-mono text-[11px] opacity-70">{row.correct.toLocaleString()}</span>
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-3">
              {rest.map((row, i) => (
                <Row key={row.user_id} rank={i + 4} row={row} isMe={row.user_id === viewerId} />
              ))}
            </div>
            {meIndex >= 0 && viewerUsername && (
              <Link
                href={`/rank/${viewerUsername}/${subject ?? "all"}`}
                className="mt-4 block text-center font-mono text-[11px] uppercase tracking-[0.12em] text-accent"
              >
                Share your rank →
              </Link>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Row({ rank, row, isMe }: { rank: number; row: LeaderboardRow; isMe: boolean }) {
  const pct = row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0;
  return (
    <div className="flex items-center gap-3 border-b border-border py-3.5">
      <span className="w-8 shrink-0 font-mono text-[12px] text-text-muted">{rank}</span>
      <Avatar name={row.username} src={row.profile_photo_url ?? row.avatar_url} size={28} />
      <span className={clsx("min-w-0 flex-1 truncate text-[15px] text-text-primary", isMe && "font-semibold")}>
        {isMe ? <>you · {row.username}</> : row.username}
      </span>
      <span className="shrink-0 text-right font-mono text-[12px] text-text-secondary">
        {row.correct.toLocaleString()} <span className="text-text-muted">· {pct}%</span>
      </span>
    </div>
  );
}
