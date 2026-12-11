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
    case "debate_result_creator": return "Results are in 🏁";
    case "prediction_settle": return "Picks are locked 🔒 What actually happened?";
    case "poll_live": return "Your poll is live 🟢 Go get the first votes";
    case "content_removed": return "We removed something you posted";
    case "debate_verified": return "Your debate blew up and got verified ✓";
    case "duel_challenge_received": return `${who} challenged you to a duel ⚔️`;
    case "duel_challenge_accepted": return `${who} accepted your duel`;
    case "duel_challenge_declined": return `${who} declined your duel`;
    case "duo_joined": return `${who} joined your Duo test ♥`;
    case "duo_ready": return "Your Duo test results are in ♥";
    case "duo_nudge": return `${who} nudged you to finish your Duo test`;
    default: return null;
  }
}

type Admin = ReturnType<typeof createClient>;

function fmt(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : String(n);
}

async function resultText(admin: Admin, userId: string, comparisonId: string) {
  const { data: r } = await admin
    .from("result_reveals")
    .select("kind, my_option_id, called_option_id, winner_option_id, my_pct, winner_pct, total_votes, streak, points")
    .eq("user_id", userId)
    .eq("comparison_id", comparisonId)
    .maybeSingle<{
      kind: string; my_option_id: string | null; called_option_id: string | null; winner_option_id: string | null;
      my_pct: number | null; winner_pct: number | null; total_votes: number; streak: number | null; points: number | null;
    }>();
  if (!r) return null;
  const { data: opts } = await admin.from("comparison_options").select("id, label").eq("comparison_id", comparisonId);
  const label = (id: string | null) => (opts as { id: string; label: string }[] | null)?.find((o) => o.id === id)?.label ?? "";
  const { data: c } = await admin.from("comparisons").select("prompt").eq("id", comparisonId).maybeSingle<{ prompt: string | null }>();
  const prompt = c?.prompt || ((opts as { label: string }[] | null) ?? []).map((o) => o.label).join(" or ");
  const q = prompt.length > 60 ? `${prompt.slice(0, 57)}…` : prompt;
  const winner = label(r.winner_option_id);
  const streak = r.streak && r.streak > 1 ? ` · ${r.streak} right in a row 🔥` : "";
  switch (r.kind) {
    case "called":
      return { title: "Called it ✅", body: `${q} is closed. You said the crowd would back ${winner}, and it did: ${r.winner_pct}%${streak}` };
    case "missed":
      return { title: `${winner} took it`, body: `${q} is closed. Your call missed this time. Your pick still stands.` };
    case "minority":
      return { title: `You rode with the ${r.my_pct}% 🦅`, body: `${q} is closed. ${winner} took the crowd. See who rode with you.` };
    case "majority":
      return { title: `You're with the ${r.my_pct}%`, body: `${q} is closed. ${winner} wins with ${fmt(r.total_votes)} votes.` };
    case "tie":
      return { title: "Dead heat 🤝", body: `${q} ended level after ${fmt(r.total_votes)} votes.` };
    case "predicted":
      return {
        title: `Called it ✅ +${r.points ?? 100} pts`,
        body: `${winner} happened.${(r.winner_pct ?? 100) < 30 ? ` Only ${r.winner_pct}% saw it coming.` : ""}${streak}`,
      };
    case "mispredicted":
      return { title: `${winner} happened`, body: `${q} is settled. Your streak resets. Call the next one.` };
    case "void":
      return { title: "Prediction voided", body: `${q} didn't happen, so nobody wins or loses points.` };
    case "creator":
      return {
        title: "Results are in 🏁",
        body: r.total_votes > 0 ? `${fmt(r.total_votes)} people voted on “${q}”. ${winner ? `${winner} wins ${r.winner_pct}%.` : "It's a tie."}` : `“${q}” closed with no votes.`,
      };
  }
  return null;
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
  } else if (n.entity_type === "duo" && n.entity_id) {
    const { data: d } = await admin.from("duo_tests").select("code").eq("id", n.entity_id).maybeSingle();
    if (d?.code) url = `/duo/${d.code}`;
    body = n.type === "duo_ready" ? "See how in sync you really are" : n.type === "duo_joined" ? "They’re answering blind now" : "10 debates, answer blind";
  } else if (n.type === "follow") {
    url = "/notifications";
  }

  if (n.type === "content_removed") body = "It broke the Community Guidelines or a copyright rule - tap to see the debate";

  // Results: worded per person from their result_reveals row (see 0114).
  // Your pick is never a loss; only a crowd call can win.
  let pushTitle = title;
  if ((n.type === "debate_result" || n.type === "debate_result_creator") && n.entity_id) {
    const r = await resultText(admin, n.recipient_id, n.entity_id);
    if (r) {
      pushTitle = r.title;
      body = r.body;
    }
  }

  const { data: subs } = await admin
    .from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("user_id", n.recipient_id);

  const payload = JSON.stringify({
    title: pushTitle,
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
