import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui/Avatar";
import { CreateGroupForm } from "@/components/CreateGroupForm";
import { formatTimeLeft } from "@/lib/countdown";

export const dynamic = "force-dynamic";

interface GroupOptionRow {
  comparison_id: string;
  label: string;
  vote_count: number;
  group_id: string;
  comparisons: { id: string; prompt: string | null; status: string; expires_at: string | null; created_at: string } | null;
}

export default async function GroupsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: groups }, { data: memberships }, { data: debateOptions }] = await Promise.all([
    supabase
      .from("groups")
      .select("id, slug, name, avatar_url, member_count, debate_wins, debate_losses")
      .order("member_count", { ascending: false })
      .limit(50),
    user
      ? supabase.from("group_members").select("group_id").eq("user_id", user.id)
      : Promise.resolve({ data: [] as { group_id: string }[] }),
    // Group-vs-group debates are polls whose options each back a group.
    supabase
      .from("comparison_options")
      .select(
        "comparison_id, label, vote_count, group_id, comparisons!comparison_options_comparison_id_fkey!inner(id, prompt, status, expires_at, created_at)"
      )
      .not("group_id", "is", null)
      .eq("comparisons.status", "active")
      .limit(40)
      .returns<GroupOptionRow[]>(),
  ]);

  const mine = new Set((memberships ?? []).map((m) => m.group_id));
  const byComparison = new Map<string, GroupOptionRow[]>();
  for (const o of debateOptions ?? []) {
    byComparison.set(o.comparison_id, [...(byComparison.get(o.comparison_id) ?? []), o]);
  }
  const live = [...byComparison.values()]
    .filter((opts) => opts.length === 2)
    .sort((a, b) => (b[0].comparisons?.created_at ?? "").localeCompare(a[0].comparisons?.created_at ?? ""))
    // Prefer a debate one of the viewer's groups is in.
    .sort((a, b) => Number(b.some((o) => mine.has(o.group_id))) - Number(a.some((o) => mine.has(o.group_id))))[0];

  const liveTotal = live ? live[0].vote_count + live[1].vote_count : 0;
  const pctOf = (n: number) => (liveTotal ? Math.round((n / liveTotal) * 100) : 50);
  const liveLeft = live?.[0].comparisons?.expires_at ? formatTimeLeft(live[0].comparisons.expires_at) : null;

  return (
    <div className="mx-auto max-w-md space-y-5 px-4 pb-6 pt-2 md:max-w-3xl">
      <div>
        <h1 className="page-title">Groups</h1>
        <p className="mt-1.5 text-[14px] text-text-secondary">
          Join a fan club, banter on its wall, and back it in group-vs-group debates.
        </p>
      </div>

      {live && (
        <Link href={`/comparison/${live[0].comparison_id}`} className="tap-scale flex h-[150px] gap-1.5">
          {live.map((o, i) => {
            const isMine = mine.has(o.group_id);
            return (
              <div
                key={o.group_id}
                className={`flex min-w-0 flex-1 flex-col justify-between p-3.5 ${
                  i === 0
                    ? "rounded-[24px_8px_8px_24px] bg-this text-this-contrast"
                    : "items-end rounded-[8px_24px_24px_8px] bg-accent-fill text-right text-white"
                }`}
              >
                <span className="font-mono text-[11px] uppercase tracking-[0.1em] opacity-60">
                  {i === 0 ? `Live group debate${liveLeft ? ` · ${liveLeft}` : ""}` : isMine ? "Your group" : "Tap to vote"}
                </span>
                <span className="min-w-0">
                  <span className="block font-display-tight text-[34px] font-semibold leading-none">{pctOf(o.vote_count)}%</span>
                  <span className="mt-1 block truncate text-[13px] font-medium">{o.label}</span>
                </span>
              </div>
            );
          })}
        </Link>
      )}

      <CreateGroupForm />

      {(groups ?? []).length === 0 ? (
        <p className="py-8 text-center text-sm text-text-secondary">No groups yet - start the first one.</p>
      ) : (
        <div className="md:grid md:grid-cols-2 md:gap-x-6">
          {(groups ?? []).map((g) => (
            <Link key={g.id} href={`/groups/${g.slug}`} className="flex items-center gap-3 border-b border-border py-3.5">
              <Avatar name={g.name} src={g.avatar_url} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold text-text-primary">{g.name}</p>
                <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-text-muted">
                  {g.member_count.toLocaleString("en")} member{g.member_count === 1 ? "" : "s"}
                  {g.debate_wins + g.debate_losses > 0 ? ` · ${g.debate_wins}-${g.debate_losses} in debates` : ""}
                </p>
              </div>
              <span className={`shrink-0 text-[13px] font-medium ${mine.has(g.id) ? "text-text-muted" : "text-accent"}`}>
                {mine.has(g.id) ? "Joined" : "Join"}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
