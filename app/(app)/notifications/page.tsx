import { PushPrompt } from "@/components/PushPrompt";
import Link from "next/link";
import { redirect } from "next/navigation";
import { clsx } from "clsx";
import { createClient } from "@/lib/supabase/server";
import { Avatar } from "@/components/ui/Avatar";
import { formatRelativeTime } from "@/lib/relativeTime";
import { MarkAllReadButton } from "@/components/MarkAllReadButton";

export const dynamic = "force-dynamic";

type NotificationType =
  | "like_comparison"
  | "like_card"
  | "comment_comparison"
  | "comment_card"
  | "reply_comment"
  | "follow"
  | "mention"
  | "card_view"
  | "debate_result"
  | "debate_result_creator"
  | "prediction_settle"
  | "poll_live"
  | "debate_verified"
  | "content_removed"
  | "duel_challenge_received"
  | "duel_challenge_accepted"
  | "duel_challenge_declined"
  | "duo_joined"
  | "duo_ready"
  | "duo_nudge";
type EntityType = "comparison" | "card" | "comment" | "card_comment" | "duel_challenge" | "duo" | null;

interface NotificationRow {
  id: string;
  type: NotificationType;
  entity_type: EntityType;
  entity_id: string | null;
  read_at: string | null;
  created_at: string;
  actor: { username: string; avatar_url: string | null; profile_photo_url: string | null } | null;
}

const FILTERS = {
  all: { label: "All", types: null },
  replies: { label: "Replies", types: ["comment_comparison", "comment_card", "reply_comment", "mention"] },
  results: { label: "Results", types: ["debate_result", "debate_result_creator", "prediction_settle", "debate_verified", "poll_live"] },
  duels: { label: "Duels", types: ["duel_challenge_received", "duel_challenge_accepted", "duel_challenge_declined"] },
} as const;
type FilterKey = keyof typeof FILTERS;

const SYSTEM_TYPES: NotificationType[] = ["duo_ready", "debate_result", "debate_result_creator", "prediction_settle", "debate_verified", "content_removed", "poll_live"];

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  const { f } = await searchParams;
  const filter: FilterKey = f && f in FILTERS ? (f as FilterKey) : "all";
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("muted_notification_types")
    .eq("id", user.id)
    .single();
  const mutedTypes = profile?.muted_notification_types ?? [];

  let query = supabase
    .from("notifications")
    .select(
      "id, type, entity_type, entity_id, read_at, created_at, actor:profiles!notifications_actor_id_fkey(username, avatar_url, profile_photo_url)"
    )
    .eq("recipient_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (mutedTypes.length) query = query.not("type", "in", `(${mutedTypes.join(",")})`);
  const filterTypes = FILTERS[filter].types;
  if (filterTypes) query = query.in("type", [...filterTypes]);
  const { data: rows } = await query.returns<NotificationRow[]>();

  const list = rows ?? [];

  const cardIds = [...new Set(list.filter((n) => n.entity_type === "card" && n.entity_id).map((n) => n.entity_id!))];
  const commentIds = [
    ...new Set(list.filter((n) => n.entity_type === "comment" && n.entity_id).map((n) => n.entity_id!)),
  ];
  const cardCommentIds = [
    ...new Set(list.filter((n) => n.entity_type === "card_comment" && n.entity_id).map((n) => n.entity_id!)),
  ];

  const duoIds = [...new Set(list.filter((n) => n.entity_type === "duo" && n.entity_id).map((n) => n.entity_id!))];

  const [{ data: cardRows }, { data: commentRows }, { data: cardCommentRows }, { data: duoRows }] = await Promise.all([
    cardIds.length
      ? supabase.from("cards").select("id, share_slug").in("id", cardIds)
      : Promise.resolve({ data: [] as { id: string; share_slug: string }[] }),
    commentIds.length
      ? supabase.from("comments").select("id, comparison_id").in("id", commentIds)
      : Promise.resolve({ data: [] as { id: string; comparison_id: string }[] }),
    cardCommentIds.length
      ? supabase
          .from("card_comments")
          .select("id, cards(share_slug)")
          .in("id", cardCommentIds)
          .returns<{ id: string; cards: { share_slug: string } | null }[]>()
      : Promise.resolve({ data: [] as { id: string; cards: { share_slug: string } | null }[] }),
    duoIds.length
      ? supabase.from("duo_tests").select("id, code").in("id", duoIds)
      : Promise.resolve({ data: [] as { id: string; code: string }[] }),
  ]);
  const duoCodeById = new Map((duoRows ?? []).map((d) => [d.id, d.code]));

  const cardSlugById = new Map((cardRows ?? []).map((c) => [c.id, c.share_slug]));
  const comparisonIdByCommentId = new Map((commentRows ?? []).map((c) => [c.id, c.comparison_id]));
  const cardSlugByCardCommentId = new Map((cardCommentRows ?? []).map((c) => [c.id, c.cards?.share_slug ?? null]));

  function linkFor(n: NotificationRow): string | null {
    if (n.entity_type === "comparison" && n.entity_id) return `/comparison/${n.entity_id}`;
    if (n.entity_type === "card" && n.entity_id) {
      const slug = cardSlugById.get(n.entity_id);
      return slug ? `/card/${slug}` : null;
    }
    if (n.entity_type === "comment" && n.entity_id) {
      const cid = comparisonIdByCommentId.get(n.entity_id);
      return cid ? `/comparison/${cid}` : null;
    }
    if (n.entity_type === "card_comment" && n.entity_id) {
      const slug = cardSlugByCardCommentId.get(n.entity_id);
      return slug ? `/card/${slug}` : null;
    }
    if (n.entity_type === "duel_challenge") return "/duels";
    if (n.entity_type === "duo" && n.entity_id) {
      const code = duoCodeById.get(n.entity_id);
      return code ? `/duo/${code}` : null;
    }
    return null;
  }

  function textFor(n: NotificationRow): React.ReactNode {
    const plain = plainTextFor(n);
    const who = n.actor ? `@${n.actor.username}` : null;
    if (who && plain.startsWith(who)) {
      return (
        <>
          <span className="font-semibold">{who}</span>
          {plain.slice(who.length)}
        </>
      );
    }
    return SYSTEM_TYPES.includes(n.type) ? <span className="font-semibold">{plain}</span> : plain;
  }

  function plainTextFor(n: NotificationRow): string {
    // Comment notifications with no actor come from a masked comment: never
    // guess a name. Anything else with no actor is a deleted account.
    const fromComment = n.type === "comment_comparison" || n.type === "reply_comment" || n.type === "mention";
    const who = n.actor ? `@${n.actor.username}` : fromComment ? "Someone (masked)" : "Someone";
    switch (n.type) {
      case "like_comparison":
        return `${who} liked your comparison`;
      case "like_card":
        return `${who} liked your card`;
      case "comment_comparison":
        return `${who} commented on your comparison`;
      case "comment_card":
        return `${who} commented on your card`;
      case "reply_comment":
        return `${who} replied to your comment`;
      case "follow":
        return `${who} started following you`;
      case "mention":
        return `${who} mentioned you in a comment`;
      case "card_view":
        return `${who} viewed your card`;
      case "debate_result":
        return "The results are in on a debate you voted on";
      case "prediction_settle":
        return "Picks are locked 🔒 Settle what actually happened";
      case "poll_live":
        return "Your scheduled poll is live. Go get the first votes";
      case "debate_result_creator":
        return "Results are in 🏁 on your debate";
      case "content_removed":
        return "We removed something you posted. It broke the Community Guidelines or a copyright rule";
      case "debate_verified":
        return "Your debate blew up and got verified ✓";
      case "duel_challenge_received":
        return `${who} challenged you to a duel`;
      case "duel_challenge_accepted":
        return `${who} accepted your duel challenge`;
      case "duel_challenge_declined":
        return `${who} declined your duel challenge`;
      case "duo_joined":
        return `${who} joined your Duo test`;
      case "duo_ready":
        return "Your Duo test results are in ♥";
      case "duo_nudge":
        return `${who} nudged you to finish your Duo test`;
    }
  }

  const fresh = list.filter((n) => !n.read_at);
  const earlier = list.filter((n) => n.read_at);

  const renderRow = (n: NotificationRow) => {
    const href = linkFor(n);
    const system = SYSTEM_TYPES.includes(n.type);
    const row = (
      <div className="flex items-start gap-3 border-b border-border py-3.5">
        {system ? (
          <span
            className={clsx(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[14px]",
              n.type === "content_removed" ? "bg-danger/15 text-danger" : "bg-accent-fill text-white"
            )}
          >
            {n.type === "debate_verified" ? "★" : n.type === "content_removed" ? "!" : "✓"}
          </span>
        ) : (
          <Avatar
            name={n.actor?.username ?? "?"}
            src={n.actor?.profile_photo_url ?? n.actor?.avatar_url ?? null}
            masked={!n.actor && (n.type === "comment_comparison" || n.type === "reply_comment" || n.type === "mention")}
            size={32}
          />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[14px] leading-snug text-text-primary">{textFor(n)}</p>
          <p className="mt-0.5 font-mono text-[11px] text-text-muted">{formatRelativeTime(n.created_at)}</p>
        </div>
        {!n.read_at && <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
      </div>
    );
    return href ? (
      <Link key={n.id} href={href} className="block">
        {row}
      </Link>
    ) : (
      <div key={n.id}>{row}</div>
    );
  };

  return (
    <div className="mx-auto max-w-md space-y-4 px-4 pb-6 pt-2">
      <div className="flex items-center justify-between">
        <h1 className="page-title">Activity</h1>
        {list.some((n) => !n.read_at) && <MarkAllReadButton />}
      </div>

      <PushPrompt />

      <div className="flex gap-2">
        {(Object.keys(FILTERS) as FilterKey[]).map((k) => (
          <Link
            key={k}
            href={k === "all" ? "/notifications" : `/notifications?f=${k}`}
            className={clsx(
              "tap-scale rounded-full border px-3.5 py-1.5 text-[13px] font-medium",
              filter === k ? "border-this bg-this text-this-contrast" : "border-border text-text-secondary"
            )}
          >
            {FILTERS[k].label}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <p className="py-12 text-center text-[14px] text-text-secondary">
          {filter === "all" ? "Nothing yet. Vote on a few polls and this fills up." : "Nothing here yet."}
        </p>
      ) : (
        <>
          {fresh.length > 0 && (
            <section>
              <p className="section-label">New</p>
              {fresh.map(renderRow)}
            </section>
          )}
          {earlier.length > 0 && (
            <section>
              <p className="section-label mt-2">Earlier</p>
              {earlier.map(renderRow)}
            </section>
          )}
        </>
      )}
    </div>
  );
}
