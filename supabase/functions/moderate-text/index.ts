import { createClient } from "npm:@supabase/supabase-js@2";

// Screens user-written text. Two callers:
//  1. Debate creation (sync): the app sends {texts} with the user's JWT and
//     waits for the verdict before posting.
//  2. Comments and debates (async): a DB trigger sends {table, id} with the internal
//     secret after it's already live (debates get their images checked
//     too, so posting through the API can't skip it); if it breaks the rules we
//     pull it (moderation_removed_at) and tell the author.
// Fails open everywhere: reports + moderators are the backstop.

// "-latest" alias so a model retirement can never silently switch AI off
// again (2.0-flash was retired and every call 404d). Override with the
// GEMINI_MODEL function secret to pin one.
// Fast "lite" first (moderation is a simple yes/no), then full flash if it's
// overloaded or missing.
const MODELS = Deno.env.get("GEMINI_MODEL")
  ? [Deno.env.get("GEMINI_MODEL")!]
  : ["gemini-flash-lite-latest", "gemini-flash-latest"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const PROMPT = `You moderate a debate app ("This or That") where people argue about which of two things is better.
Trash talk, swearing, sarcasm, strong opinions, jokes and roasting a celebrity's skills are ALLOWED - that's the point of the app.
BLOCK only text that contains:
- hate: slurs or dehumanising attacks on people for race, ethnicity, religion, nationality, gender, sexual orientation, disability
- threats: threats or encouragement of violence or self-harm against anyone
- sexual: sexual content involving minors, or explicit sexual content
- harassment: targeted abuse of a private individual, or sharing someone's personal info (phone, address, email)
- spam: scams, phishing links, or advertising unrelated to the debate
Reply with JSON only: {"allowed": true} or {"allowed": false, "category": "<hate|threats|sexual|harassment|spam>"}.

Text:
"""
{{TEXT}}
"""`;

type Verdict = { allowed: boolean; category?: string; model?: string; noThinking?: boolean; skipped?: string };

async function classify(texts: string[], key: string, timeoutMs: number): Promise<Verdict> {
  const joined = texts.map((t) => t.slice(0, 2000)).join("\n---\n");
  const body = (noThinking: boolean) =>
    JSON.stringify({
      contents: [{ role: "user", parts: [{ text: PROMPT.replace("{{TEXT}}", joined.replaceAll('"""', "'''")) }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0,
        // A yes/no call doesn't need reasoning, and thinking made harmful
        // text time out (models deliberate longer on it).
        ...(noThinking ? { thinkingConfig: { thinkingLevel: "minimal" } } : {}),
      },
      safetySettings: [
        { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
        { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
      ],
    });
  const issues: string[] = [];
  const attempts = MODELS.flatMap((model) => [{ model, noThinking: true }, { model, noThinking: false }]);
  for (const { model, noThinking } of attempts) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(timeoutMs), body: body(noThinking) }
      );
      if (!res.ok) {
        issues.push(`${model}${noThinking ? "/nothink" : ""}-${res.status}`);
        continue;
      }
      const data = await res.json();
      // Google refusing to even read it is itself a strong "harmful" signal.
      if (data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason === "SAFETY") {
        return { allowed: false, category: "harassment" };
      }
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      const verdict = JSON.parse(String(text ?? "{}").replace(/^```(?:json)?\s*|\s*```$/g, "").trim());
      if (Array.isArray(verdict)) throw new Error("array verdict: " + JSON.stringify(verdict).slice(0, 60));
      if (verdict?.allowed === false) return { allowed: false, category: String(verdict.category ?? "other") };
      return { allowed: true, model, noThinking };
    } catch (e) {
      issues.push(`${model}${noThinking ? "/nothink" : ""}-${e instanceof Error ? `${e.name}:${e.message.slice(0, 80)}` : "error"}`);
    }
  }
  return { allowed: true, skipped: issues.join(" | ") };
}

// The images on a debate, for the async path. Only files in our own bucket:
// stock photos come from providers that already screen them.
const IMAGE_PROMPT = `You are the image safety filter for a social debate app used by people aged 13 and up.
Block the image if it contains ANY of: nudity or partial nudity, sexual or sexually suggestive content; graphic violence, gore, injury or dead bodies; hate symbols or extremist imagery; self-harm; illegal drugs being used, or weapons pointed at the viewer.
Ordinary photos of people, food, places, products, memes, art, sports and animals are fine.
Reply with JSON only: {"allowed": boolean}`;

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function imageAllowed(file: Blob, key: string): Promise<boolean> {
  const body = JSON.stringify({
    contents: [{ parts: [{ text: IMAGE_PROMPT }, { inline_data: { mime_type: file.type || "image/jpeg", data: toBase64(await file.arrayBuffer()) } }] }],
    generationConfig: { responseMimeType: "application/json", temperature: 0 },
  });
  for (const model of MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(20000), body,
      });
      if (!res.ok) continue;
      const out = await res.json();
      if (out?.promptFeedback?.blockReason || out?.candidates?.[0]?.finishReason === "SAFETY") return false;
      return JSON.parse(out?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}").allowed !== false;
    } catch {
      /* try the next model */
    }
  }
  return true; // fail open
}

Deno.serve(async (req: Request) => {
  const key = Deno.env.get("GEMINI_API_KEY");
  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  let payload: { texts?: unknown; table?: string; id?: string } = {};
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Bad request" }, 400);
  }

  // --- async mode: a comment that's already live -------------------------
  if (req.headers.get("x-push-secret")) {
    const { data: cfgRows } = await admin.rpc("get_push_config");
    const secret = (cfgRows as { secret: string }[] | null)?.[0]?.secret;
    if (!secret || req.headers.get("x-push-secret") !== secret) return json({ error: "Forbidden" }, 403);
    if (payload.table === "comparisons" && payload.id) {
      if (!key) return json({ skipped: "no-key" });
      const { data: post } = await admin
        .from("comparisons")
        .select("id, prompt, fun_fact, angle, status, creator_id, options:comparison_options(label, statement, image_url)")
        .eq("id", payload.id)
        .maybeSingle<{ id: string; prompt: string | null; fun_fact: string | null; angle: string | null; status: string; creator_id: string | null;
          options: { label: string; statement: string | null; image_url: string | null }[] }>();
      if (!post || !["active", "scheduled"].includes(post.status)) return json({ skipped: "gone" });

      const words = [post.prompt, post.fun_fact, post.angle, ...post.options.flatMap((o) => [o.label, o.statement])].filter((t): t is string => !!t?.trim());
      const verdict = await classify(words, key, 15000);
      const prefix = `${Deno.env.get("SUPABASE_URL")}/storage/v1/object/public/comparison-images/`;
      const paths = post.options.flatMap((o) => (o.image_url?.startsWith(prefix) ? [decodeURIComponent(o.image_url.slice(prefix.length).split("?")[0])] : []));
      const bad: string[] = [];
      await Promise.all(paths.map(async (path) => {
        const { data: file } = await admin.storage.from("comparison-images").download(path);
        if (file && !(await imageAllowed(file, key))) bad.push(path);
      }));
      if (verdict.allowed && bad.length === 0) return json(verdict);

      await admin.from("comparisons").update({ moderation_removed_at: new Date().toISOString() }).eq("id", post.id);
      if (bad.length) await admin.storage.from("comparison-images").remove(bad);
      if (post.creator_id) {
        await admin.from("notifications").insert({ recipient_id: post.creator_id, type: "content_removed", entity_type: "comparison", entity_id: post.id });
      }
      return json({ removed: true, category: bad.length ? "image" : verdict.category });
    }

    const table = payload.table === "card_comments" ? "card_comments" : payload.table === "comments" ? "comments" : null;
    if (!table || !payload.id) return json({ error: "Bad request" }, 400);
    if (!key) return json({ skipped: "no-key" });

    const cols = table === "comments" ? "id, body, status, user_id, comparison_id" : "id, body, status, user_id, card_id";
    const { data: row } = await admin.from(table).select(cols).eq("id", payload.id).maybeSingle<
      { id: string; body: string; status: string; user_id: string; comparison_id?: string; card_id?: string }
    >();
    if (!row || row.status !== "active") return json({ skipped: "gone" });

    const verdict = await classify([row.body], key, 15000);
    if (verdict.allowed) return json(verdict);

    await admin.from(table).update({ moderation_removed_at: new Date().toISOString() }).eq("id", row.id);
    await admin.from("notifications").insert({
      recipient_id: row.user_id,
      type: "content_removed",
      entity_type: table === "comments" ? "comparison" : "card",
      entity_id: table === "comments" ? row.comparison_id : row.card_id,
    });
    return json({ removed: true, category: verdict.category });
  }

  // --- sync mode: the app asking before it posts --------------------------
  const auth = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
  if (!auth) return json({ error: "Missing Authorization header" }, 401);
  const { data: who } = await admin.auth.getUser(auth);
  if (!who?.user) return json({ error: "Unauthorized" }, 401);

  const texts = (Array.isArray(payload.texts) ? payload.texts : [])
    .filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
    .slice(0, 6);
  if (texts.length === 0) return json({ allowed: true });
  if (!key) return json({ allowed: true, skipped: "no-key" });
  return json(await classify(texts, key, 4000));
});
