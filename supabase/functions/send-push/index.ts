import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// Called by the push_on_notification trigger (pg_net) with a notification
// id. Authenticated by a shared secret header - the trigger is the only
// caller. Builds the same text the in-app notifications page shows and
// sends it to every device the recipient turned notifications on for.

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const MASKABLE = new Set(["comment_comparison", "reply_comment", "mention"]);

function textFor(type: string, who: string): string | null {
  switch (type) {
    case "like_comparison": return `${who} liked your debate`;
    case "like_card": return `${who} liked your card`;
    case "comment_comparison": return `${who} commented on your debate`;
    case "comment_card": return `${who} commented on your card`;
    case "reply_comment": return `${who} replied to your comment`;
    case "comment_like": return `${who} liked your comment`;
    case "follow": return `${who} started following you`;
    case "mention": return `${who} mentioned you`;
    case "debate_result": return "The results are in on a debate you voted on";
    case "content_removed": return "We removed one of your comments";
    case "debate_verified": return "Your debate blew up and got verified ✓";
    case "duel_challenge_received": return `${who} challenged you to a duel ⚔️`;
    case "duel_challenge_accepted": return `${who} accepted your duel`;
    case "duel_challenge_declined": return `${who} declined your duel`;
    default: return null;
  }
}

Deno.serve(async (req: Request) => {
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  // Keys + shared secret live in the database (private.push_config), read
  // via a service_role-only RPC, so nothing secret sits in env or the repo.
  const { data: cfgRows } = await admin.rpc("get_push_config");
  const cfg = (cfgRows as { secret: string; vapid_public: string; vapid_private: string; vapid_subject: string }[] | null)?.[0];
  if (!cfg) return json({ error: "Push not configured" }, 500);
  if (req.headers.get("x-push-secret") !== cfg.secret) return json({ error: "Forbidden" }, 403);
  webpush.setVapidDetails(cfg.vapid_subject, cfg.vapid_public, cfg.vapid_private);

  let notificationId: string | undefined;
  try {
    notificationId = (await req.json())?.notification_id;
  } catch {
    // fallthrough
  }
  if (!notificationId) return json({ error: "Missing notification_id" }, 400);

  const { data: n } = await admin
    .from("notifications")
    .select("id, type, entity_type, entity_id, recipient_id, actor:profiles!notifications_actor_id_fkey(username)")
    .eq("id", notificationId)
    .maybeSingle<{
      id: string; type: string; entity_type: string | null; entity_id: string | null; recipient_id: string;
      actor: { username: string } | null;
    }>();
  if (!n) return json({ skipped: "not found" });

  const who = n.actor ? `@${n.actor.username}` : MASKABLE.has(n.type) ? "Someone (masked)" : "Someone";
  const title = textFor(n.type, who);
  if (!title) return json({ skipped: "type" });

  // Where a tap should land, and a preview of the words when it's a comment.
  let url = "/notifications";
  let body = "Tap to see it on This or That";
  if (n.entity_type === "comparison" && n.entity_id) {
    url = `/comparison/${n.entity_id}`;
    const { data: c } = await admin.from("comparisons").select("prompt").eq("id", n.entity_id).maybeSingle();
    if (c?.prompt) body = c.prompt;
  } else if (n.entity_type === "comment" && n.entity_id) {
    const { data: c } = await admin
      .from("comments").select("comparison_id, body, status").eq("id", n.entity_id).maybeSingle();
    if (c) {
      url = `/comparison/${c.comparison_id}`;
      if (c.status === "active" && c.body) body = `“${c.body.slice(0, 140)}”`;
    }
  } else if (n.entity_type === "card" && n.entity_id) {
    const { data: c } = await admin.from("cards").select("share_slug").eq("id", n.entity_id).maybeSingle();
    if (c?.share_slug) url = `/card/${c.share_slug}`;
  } else if (n.entity_type === "card_comment" && n.entity_id) {
    const { data: c } = await admin
      .from("card_comments").select("body, status, cards(share_slug)").eq("id", n.entity_id)
      .maybeSingle<{ body: string; status: string; cards: { share_slug: string } | null }>();
    if (c?.cards?.share_slug) url = `/card/${c.cards.share_slug}`;
    if (c?.status === "active" && c.body) body = `“${c.body.slice(0, 140)}”`;
  } else if (n.entity_type === "duel_challenge") {
    url = "/duels";
  } else if (n.type === "follow") {
    url = "/notifications";
  }

  if (n.type === "content_removed") body = "It broke the Community Guidelines - tap to see the debate";

  const { data: subs } = await admin
    .from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.recipient_id);

  const payload = JSON.stringify({
    title,
    body,
    url,
    // Same type + thing replaces the earlier alert instead of stacking 10.
    tag: `${n.type}:${n.entity_id ?? n.id}`,
  });

  let sent = 0;
  const dead: string[] = [];
  await Promise.all(
    (subs ?? []).map(async (s) => {
      try {
        await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          payload,
          { TTL: 60 * 60 * 24, urgency: "normal" }
        );
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) dead.push(s.id);
      }
    })
  );
  if (dead.length) await admin.from("push_subscriptions").delete().in("id", dead);
  if (sent) {
    await admin.from("push_subscriptions").update({ last_sent_at: new Date().toISOString() })
      .eq("user_id", n.recipient_id).not("id", "in", `(${dead.join(",") || "00000000-0000-0000-0000-000000000000"})`);
  }

  return json({ sent, removed: dead.length });
});
