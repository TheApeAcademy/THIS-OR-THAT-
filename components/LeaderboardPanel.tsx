"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { PlayModeTabs } from "@/components/PlayFeed";
import { PlayDeskTabs, PlayDeskChip } from "@/components/play/PlayDeskFeed";
import { useIsDesktop } from "@/lib/useIsDesktop";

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
  const isDesktop = useIsDesktop();

  const goSubject = (s: string | null) =>
    router.push(s ? `/play?mode=leaderboard&subject=${s}` : "/play?mode=leaderboard");

  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);
  const meIndex = rows.findIndex((r) => r.user_id === viewerId);
  // Order the podium #2, #1, #3 so the winner stands in the middle.
  const podiumOrder = [podium[1], podium[0], podium[2]].filter(Boolean) as LeaderboardRow[];
  const podiumStyle = (rank: number) =>
    rank === 0
      ? "h-[236px] bg-accent-fill text-white"
      : rank === 1
        ? "h-[176px] bg-surface text-text-primary"
        : "h-[146px] bg-this text-this-contrast";

  if (isDesktop) {
    return (
      <DeskBoard
        rows={rows}
        subject={subject}
        subjects={subjects}
        viewerId={viewerId}
        viewerUsername={viewerUsername}
        onSubject={goSubject}
      />
    );
  }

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
                      <span className="block font-mono text-[11px] opacity-70">{row.correct.toLocaleString("en")}</span>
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
        {row.correct.toLocaleString("en")} <span className="text-text-muted">· {pct}%</span>
      </span>
    </div>
  );
}

// Desktop v3 · Ranks: podium for the top 3, then a proper table, your row
// highlighted. Empty boards keep the podium with open slots.
function DeskBoard({
  rows,
  subject,
  subjects,
  viewerId,
  viewerUsername,
  onSubject,
}: {
  rows: LeaderboardRow[];
  subject: string | null;
  subjects: PlaySubject[];
  viewerId: string | null;
  viewerUsername: string | null;
  onSubject: (s: string | null) => void;
}) {
  const acc = (r: LeaderboardRow) => (r.total > 0 ? Math.round((r.correct / r.total) * 100) : 0);
  const slot = (place: number) => rows[place - 1] ?? null;
  const pod = [
    { place: 2, h: 110 },
    { place: 1, h: 150 },
    { place: 3, h: 84 },
  ];
  const meIndex = rows.findIndex((r) => r.user_id === viewerId);
  return (
    <div className="min-h-full">
      <div className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="flex h-[60px] items-center justify-between px-5">
          <PlayDeskTabs mode="leaderboard" subject={subject} />
          {meIndex >= 0 && viewerUsername && (
            <Link href={`/rank/${viewerUsername}/${subject ?? "all"}`} className="text-[13px] font-semibold text-accent hover:underline">
              Share your rank
            </Link>
          )}
        </div>
        {subjects.length > 0 && (
          <div className="flex gap-2 overflow-x-auto border-t border-border px-5 py-3 [scrollbar-width:none]">
            <PlayDeskChip on={subject === null} onClick={() => onSubject(null)}>
              All subjects
            </PlayDeskChip>
            {subjects.map((s) => (
              <PlayDeskChip key={s.slug} on={subject === s.slug} onClick={() => onSubject(s.slug)}>
                {s.label}
              </PlayDeskChip>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-end gap-2.5 px-10 pt-8">
        {pod.map(({ place, h }) => {
          const r = slot(place);
          return (
            <div key={place} className="flex flex-1 flex-col items-center gap-2">
              {r ? (
                <>
                  <Avatar name={r.username} src={r.profile_photo_url ?? r.avatar_url} size={place === 1 ? 64 : 52} />
                  <Link href={`/u/${r.username}`} className="max-w-full truncate text-[15px] font-bold text-text-primary hover:underline">
                    @{r.username}
                  </Link>
                  <span className="font-mono text-[12px] text-text-secondary">{r.correct.toLocaleString("en")} right</span>
                </>
              ) : (
                <>
                  <span className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-dashed border-border-strong text-text-muted">?</span>
                  <span className="text-[14px] font-semibold text-text-muted">Be the first</span>
                  <span className="font-mono text-[12px] text-transparent">0</span>
                </>
              )}
              <div
                className={clsx(
                  "flex w-full justify-center rounded-t-2xl pt-2.5 text-[28px] font-bold",
                  place === 1 ? "text-white" : "bg-surface-raised text-text-primary"
                )}
                style={{ height: h, background: place === 1 ? "linear-gradient(180deg,#f2a23a,#5a3208)" : undefined }}
              >
                {place}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-[48px_minmax(0,1fr)_110px_100px] border-t border-border px-5 py-2.5 font-mono text-[11px] tracking-[0.1em] text-text-muted">
        <span>#</span>
        <span>PLAYER</span>
        <span>RIGHT</span>
        <span>ACCURACY</span>
      </div>
      {rows.length === 0 && <p className="border-t border-border px-5 py-10 text-center text-[14px] text-text-secondary">No scores yet. Answer some trivia to get on the board.</p>}
      {rows.map((r, i) => {
        const me = r.user_id === viewerId;
        return (
          <div
            key={r.user_id}
            className={clsx("grid grid-cols-[48px_minmax(0,1fr)_110px_100px] items-center border-t border-border px-5 py-3 text-[14px]", me && "bg-surface-raised")}
          >
            <span className={clsx("font-mono", i < 3 ? "text-[#f2a23a]" : "text-text-muted")}>{i + 1}</span>
            <span className="flex min-w-0 items-center gap-2.5">
              <Avatar name={r.username} src={r.profile_photo_url ?? r.avatar_url} size={28} />
              <Link href={`/u/${r.username}`} className="truncate font-semibold text-text-primary hover:underline">
                {me ? `You · @${r.username}` : `@${r.username}`}
              </Link>
            </span>
            <span className="font-mono text-[13px] text-text-primary">{r.correct.toLocaleString("en")}</span>
            <span className="font-mono text-[13px] text-text-secondary">{acc(r)}%</span>
          </div>
        );
      })}
    </div>
  );
}
