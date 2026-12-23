import { createClient } from "npm:@supabase/supabase-js@2";

// Screens user-uploaded images before they're attached to a debate or
// profile. Only the caller's own files in our buckets can be checked (so
// this can't be used to fetch arbitrary URLs). Anything flagged is deleted
// from storage and reported back as blocked.
//
// Fails open (returns ok) if the AI check is unavailable, so an outage
// doesn't stop people posting - reports + moderators still backstop it.

// "-latest" alias so a model retirement can never silently switch AI off
// again (2.0-flash was retired and every call 404d). Override with the
// GEMINI_MODEL function secret to pin one.
const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "gemini-flash-latest";
const BUCKETS = ["comparison-images", "profile-photos", "avatars"];
// At or above the buckets' own 8 MiB cap, so no accepted upload is too big to check.
const MAX_BYTES = 8_388_608;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const PROMPT = `You are the image safety filter for a social debate app used by people aged 13 and up.
Decide if this image may be posted. Block it if it contains ANY of:
- nudity or partial nudity, sexual or sexually suggestive content
- graphic violence, gore, injury, or dead bodies
- hate symbols or extremist imagery
- self-harm
- illegal drugs being used, or weapons pointed at the viewer
Ordinary photos of people, food, places, products, memes, art, sports and animals are fine.
Reply with JSON only: {"allowed": boolean, "reason": "short reason if blocked, else empty"}`;

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
}

Deno.serve(async (req: Request) => {
  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json({ error: "Missing Authorization header" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const caller = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
    } = await caller.auth.getUser();
    if (!user) return json({ error: "Not authenticated" }, 401);

    const { urls } = (await req.json().catch(() => ({}))) as { urls?: unknown };
    if (!Array.isArray(urls) || urls.length === 0 || urls.length > 6) return json({ error: "Send 1-6 urls." }, 400);

    const publicPrefix = `${supabaseUrl}/storage/v1/object/public/`;
    const targets: { url: string; bucket: string; path: string }[] = [];
    for (const u of urls) {
      if (typeof u !== "string" || !u.startsWith(publicPrefix)) return json({ error: "Not one of our files." }, 400);
      const rest = decodeURIComponent(u.slice(publicPrefix.length).split("?")[0]);
      const [bucket, ...pathParts] = rest.split("/");
      const path = pathParts.join("/");
      if (!BUCKETS.includes(bucket) || pathParts[0] !== user.id || path.includes("..")) {
        return json({ error: "You can only check your own uploads." }, 403);
      }
      targets.push({ url: u, bucket, path });
    }

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    if (!geminiKey) return json({ ok: true, skipped: "no-key", blocked: [] });

    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const blocked: { url: string; reason: string }[] = [];

    await Promise.all(
      targets.map(async (t) => {
        const { data: file, error } = await admin.storage.from(t.bucket).download(t.path);
        if (error || !file) return;
        if (file.size > MAX_BYTES) return;
        const mime = file.type && file.type.startsWith("image/") ? file.type : "image/jpeg";
        if (!/^image\/(png|jpe?g|webp|gif|heic|heif)$/.test(mime)) return;

        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${geminiKey}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            // A slow model must not hang the upload - timeout throws and the
            // outer catch fails open.
            signal: AbortSignal.timeout(20000),
            body: JSON.stringify({
              contents: [
                { parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: toBase64(await file.arrayBuffer()) } }] },
              ],
              generationConfig: { responseMimeType: "application/json", temperature: 0 },
            }),
          }
        );
        if (!res.ok) return; // fail open
        const out = await res.json();

        // Gemini's own safety system refusing the image is itself a block.
        if (out?.promptFeedback?.blockReason || out?.candidates?.[0]?.finishReason === "SAFETY") {
          blocked.push({ url: t.url, reason: "Flagged by safety filter" });
          return;
        }
        const text: string | undefined = out?.candidates?.[0]?.content?.parts?.[0]?.text;
        try {
          const verdict = JSON.parse(text ?? "{}") as { allowed?: boolean; reason?: string };
          if (verdict.allowed === false) blocked.push({ url: t.url, reason: verdict.reason || "Not allowed" });
        } catch {
          /* unparseable - fail open */
        }
      })
    );

    if (blocked.length) {
      for (const b of blocked) {
        const t = targets.find((x) => x.url === b.url)!;
        await admin.storage.from(t.bucket).remove([t.path]);
      }
    }

    return json({ ok: blocked.length === 0, blocked });
  } catch (e) {
    return json({ ok: true, skipped: "error", error: e instanceof Error ? e.message : "unknown", blocked: [] });
  }
});
