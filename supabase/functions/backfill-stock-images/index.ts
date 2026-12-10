import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

// Photo matcher: gives each debate option a photo of the actual thing.
// "Nutella vs Peanut butter" gets a jar of Nutella and a jar of peanut
// butter, not two random food photos.
//
//  1. Plan: the AI reads the whole debate (question + every option) and says,
//     per option, whether it's a NAMED thing (a person, brand, product, film,
//     place, team...) with its exact Wikipedia article, a GENERIC thing a
//     stock photo shows well, or NONE (years, "Agree" - a photo adds nothing).
//  2. Fetch: named things try Wikipedia's free-licence lead image first, then
//     a specific Pexels search; generic things go straight to Pexels.
//  3. Check: one AI vision pass per debate confirms each candidate really
//     shows the thing before it's used. Wrong pick -> next candidate.
//  4. All-or-nothing per debate: a card with one photo and one blank side
//     looks broken, so if any side can't be matched the debate goes
//     text-only (which the feed handles).
//
// Photos are re-hosted in our bucket with a credit line (Wikimedia licences
// require attribution; Pexels asks for it). Results are cached per thing, so
// "Burna Boy" is looked up once across every debate.
//
// Callers: the scheduled job (x-push-secret) or an admin (JWT).

const DEBATES_PER_RUN = 5;
// Lite first: higher rate limits and rarely overloaded; the full model is
// the fallback when lite is busy or returns junk.
const MODELS = ["gemini-flash-lite-latest", Deno.env.get("GEMINI_MODEL") ?? "gemini-flash-latest"];
const UA = "ThisOrThatPhotoMatcher/1.0 (https://this-or-that-fawn-rho.vercel.app)";
const MAX_BYTES = 4_000_000;

type Kind = "named" | "generic" | "none";
interface PlanItem {
  side: string;
  kind: Kind;
  wiki: string | null;
  query: string;
  desc: string;
}
interface Photo {
  url: string; // remote url to download
  source: "wikimedia" | "pexels";
  credit: string;
}
interface Stored {
  url: string;
  source: string;
  credit: string;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function stripHtml(s: string) {
  return s.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
}

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

class RateLimited extends Error {}
const RATE = Symbol("rate-limited");
let lastAiIssue = "";

async function gemini(model: string, key: string, parts: unknown[], timeoutMs: number): Promise<unknown> {
  // Newer models take thinkingLevel, 2.5-era ones thinkingBudget; a quick
  // pick doesn't need deliberation either way (full thinking times out).
  const thinkingConfigs = [{ thinkingLevel: "minimal" }, { thinkingBudget: 0 }, null];
  for (let attempt = 0; attempt < thinkingConfigs.length; attempt++) {
    const thinking = thinkingConfigs[attempt];
    const last = attempt === thinkingConfigs.length - 1;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        body: JSON.stringify({
          contents: [{ role: "user", parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0,
            ...(thinking ? { thinkingConfig: thinking } : {}),
          },
        }),
      }
    ).catch(() => null);
    if (!res) {
      lastAiIssue = `${model}: no response`;
      return null; // timed out - a heavier retry would only be slower
    }
    if (res.status === 429) {
      lastAiIssue = `${model}: 429 rate limited`;
      return RATE; // caller tries the next model; all limited -> stop the run
    }
    if (!res.ok) {
      lastAiIssue = `${model}: ${res.status} ${(await res.text().catch(() => "")).slice(0, 160)}`;
      if (res.status === 400 && !last) continue; // this model doesn't take that thinking setting
      return null; // 5xx/overloaded: caller moves to the next model
    }
    const data = await res.json().catch(() => null);
    const text = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
    try {
      return JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
    } catch {
      lastAiIssue = `${model}: unparseable ${text.slice(0, 120)}`;
      return null;
    }
  }
  return null;
}

const PLAN_PROMPT = `You pick photos for a debate app. For each option below, decide how to illustrate it.

Debate question: "{{PROMPT}}"
Category: {{CATEGORY}}
Options:
{{OPTIONS}}

For EACH option return:
- "side": the option's letter
- "kind": "named" if it is a specific real person, brand, product, food brand, film, show, game, team, league, vehicle model, place, landmark, artwork or event; "generic" if it is an everyday thing, food, animal, activity or idea a stock photo can show; "none" if no photo can represent it (years, numbers, "Agree"/"Disagree", abstract phrases).
- "wiki": for "named", the exact title of its English Wikipedia article (e.g. "Nutella", "Burna Boy", "Lexus RX"); otherwise null. Use the debate's context to pick the right meaning (in a food debate "Boli" is roasted plantain).
- "query": a 2-5 word stock-photo search that shows exactly this option in this debate's context (e.g. "Nutella jar", "peanut butter jar", "woman jogging sunrise", "roasted plantain"). Never just a category word.
- "desc": what the photo must clearly show, under 12 words.

Reply with JSON only: {"options":[{"side":"a","kind":"named","wiki":"...","query":"...","desc":"..."}]}`;

async function plan(
  key: string,
  prompt: string,
  category: string,
  options: { side: string; label: string }[]
): Promise<PlanItem[] | null> {
  const text = PLAN_PROMPT.replace("{{PROMPT}}", prompt || "(no question - just pick one)")
    .replace("{{CATEGORY}}", category || "general")
    .replace("{{OPTIONS}}", options.map((o) => `${o.side}) ${o.label}`).join("\n"));
  let items: PlanItem[] | undefined;
  let limited = 0;
  for (const model of MODELS) {
    const raw = await gemini(model, key, [{ text }], 40000);
    if (raw === RATE) {
      limited++;
      continue;
    }
    const out = raw as { options?: PlanItem[] } | PlanItem[] | null;
    // Accept {options:[...]} or a bare array.
    const got = Array.isArray(out) ? out : out?.options;
    if (Array.isArray(got) && got.length) {
      items = got;
      break;
    }
  }
  if (!items) {
    if (limited === MODELS.length) throw new RateLimited(lastAiIssue);
    return null;
  }
  return options.map((o) => {
    const it = items.find((x) => x?.side === o.side);
    const kind: Kind = it?.kind === "named" || it?.kind === "generic" || it?.kind === "none" ? it.kind : "generic";
    return {
      side: o.side,
      kind,
      wiki: kind === "named" && typeof it?.wiki === "string" && it.wiki.trim() ? it.wiki.trim() : null,
      query: (typeof it?.query === "string" && it.query.trim()) || o.label,
      desc: (typeof it?.desc === "string" && it.desc.trim()) || o.label,
    };
  });
}

/** One vision call checks every pending photo in a debate at once. */
async function checkPhotos(
  key: string,
  debate: string,
  pending: { label: string; desc: string; bytes: ArrayBuffer; mime: string; fromArticle: boolean }[]
): Promise<boolean[] | null> {
  // A photo taken from the thing's own encyclopedia article already has its
  // identity settled (and vision models won't recognise people's faces), so
  // those are only checked for being a usable, safe photo.
  const lines = pending
    .map((p, i) =>
      p.fromArticle
        ? `Image ${i + 1}: the encyclopedia photo for "${p.label}" (${p.desc}). Identity is already confirmed - only check it is a real photo of that kind of thing.`
        : `Image ${i + 1}: should clearly show "${p.label}" - ${p.desc}`
    )
    .join("\n");
  const text = `A debate asks: "${debate || "which one?"}". Each image below will illustrate one option.
${lines}
For each image answer true or false. Always false if it is mainly text, a logo on a blank background, a map, a diagram, a flag, or has nudity, gore or anything unsuitable for teenagers. Otherwise true when it fits its line above.
Reply with JSON only: {"matches":[true,false,...]} in image order.`;
  const parts: unknown[] = [{ text }];
  for (const p of pending) parts.push({ inline_data: { mime_type: p.mime, data: toBase64(p.bytes) } });
  let limited = 0;
  for (const model of MODELS) {
    const raw = await gemini(model, key, parts, 40000);
    if (raw === RATE) {
      limited++;
      continue;
    }
    const out = raw as { matches?: unknown[] } | null;
    if (Array.isArray(out?.matches) && out!.matches.length === pending.length) return out!.matches.map((m) => m === true);
  }
  if (limited === MODELS.length) throw new RateLimited(lastAiIssue);
  return null;
}

async function wikiPhoto(title: string): Promise<Photo | null> {
  const api =
    `https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=pageimages` +
    `&piprop=thumbnail|name&pithumbsize=900&pilicense=free&titles=${encodeURIComponent(title)}`;
  const res = await fetch(api, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) }).catch(() => null);
  if (!res?.ok) return null;
  const data = await res.json().catch(() => null);
  const page = Object.values((data?.query?.pages ?? {}) as Record<string, { thumbnail?: { source: string }; pageimage?: string }>)[0];
  if (!page?.thumbnail?.source || !page.pageimage) return null;
  if (/\.svg$/i.test(page.pageimage)) return null; // logos/diagrams

  // Credit line from the file's metadata (licences require attribution).
  let credit = "Wikimedia Commons";
  const metaRes = await fetch(
    `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=extmetadata` +
      `&titles=${encodeURIComponent("File:" + page.pageimage)}`,
    { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(10000) }
  ).catch(() => null);
  if (metaRes?.ok) {
    const meta = await metaRes.json().catch(() => null);
    const info = Object.values((meta?.query?.pages ?? {}) as Record<string, { imageinfo?: { extmetadata?: Record<string, { value: string }> }[] }>)[0]
      ?.imageinfo?.[0]?.extmetadata;
    const artist = info?.Artist?.value ? stripHtml(info.Artist.value).slice(0, 80) : "";
    const licence = info?.LicenseShortName?.value ? stripHtml(info.LicenseShortName.value) : "";
    credit = [artist, licence].filter(Boolean).join(" / ") + " · Wikimedia Commons";
    credit = credit.replace(/^ · /, "");
  }
  return { url: page.thumbnail.source, source: "wikimedia", credit };
}

async function pexelsPhotos(query: string, key: string): Promise<Photo[]> {
  const res = await fetch(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=3&orientation=portrait`,
    { headers: { Authorization: key }, signal: AbortSignal.timeout(10000) }
  ).catch(() => null);
  if (!res?.ok) return [];
  const data = await res.json().catch(() => null);
  return ((data?.photos ?? []) as { src?: { large?: string }; photographer?: string }[])
    .filter((p) => p.src?.large)
    .map((p) => ({ url: p.src!.large!, source: "pexels" as const, credit: `${p.photographer ?? "Pexels"} · Pexels` }));
}

async function download(url: string): Promise<{ bytes: ArrayBuffer; mime: string } | null> {
  const res = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!res?.ok) return null;
  const mime = (res.headers.get("content-type") ?? "image/jpeg").split(";")[0];
  if (!/^image\/(jpeg|png|webp)$/.test(mime)) return null;
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES || bytes.byteLength < 2000) return null;
  return { bytes, mime };
}

async function cached(admin: SupabaseClient, key: string): Promise<Stored | null | undefined> {
  const { data } = await admin.from("image_cache").select("url, source, credit").eq("key", key).maybeSingle();
  if (!data) return undefined; // never looked
  return data.url ? (data as Stored) : null; // null = looked, nothing usable
}

async function store(admin: SupabaseClient, file: { bytes: ArrayBuffer; mime: string }): Promise<string | null> {
  const ext = file.mime === "image/png" ? "png" : file.mime === "image/webp" ? "webp" : "jpg";
  const path = `stock/${crypto.randomUUID()}.${ext}`;
  const { error } = await admin.storage
    .from("comparison-images")
    .upload(path, new Blob([file.bytes], { type: file.mime }), { contentType: file.mime });
  return error ? null : admin.storage.from("comparison-images").getPublicUrl(path).data.publicUrl;
}

function cacheKeyFor(item: PlanItem, source?: string) {
  return source === "wikimedia" || (!source && item.wiki) ? `wiki:${item.wiki!.toLowerCase()}` : `q:${item.query.toLowerCase()}`;
}

/** Finds, checks and re-hosts a photo for every option of one debate. */
async function matchDebate(
  admin: SupabaseClient,
  keys: { gemini: string; pexels?: string },
  debate: string,
  labels: string[],
  items: PlanItem[]
): Promise<{ picks: (Stored | null)[]; aborted: boolean; trace: string[] }> {
  const picks: (Stored | null)[] = labels.map(() => null);
  const trace: string[] = [];
  const queues: Photo[][] = labels.map(() => []);
  const open = new Set<number>();

  await Promise.all(
    items.map(async (item, i) => {
      for (const k of [item.wiki ? cacheKeyFor(item) : null, `q:${item.query.toLowerCase()}`]) {
        if (!k) continue;
        const hit = await cached(admin, k);
        if (hit) {
          picks[i] = hit;
          return;
        }
      }
      if (item.kind === "named" && item.wiki) {
        const w = await wikiPhoto(item.wiki);
        if (w) queues[i].push(w);
      }
      if (keys.pexels) queues[i].push(...(await pexelsPhotos(item.query, keys.pexels)));
      if (!queues[i].length) trace.push(`${labels[i]}: no candidates (wiki=${item.wiki ?? "-"}, q=${item.query})`);
      open.add(i);
    })
  );

  // Up to 3 rounds: try each open option's next candidate, check them together.
  for (let round = 0; round < 3 && open.size; round++) {
    const pending: { i: number; photo: Photo; file: { bytes: ArrayBuffer; mime: string } }[] = [];
    await Promise.all(
      [...open].map(async (i) => {
        while (queues[i].length) {
          const photo = queues[i].shift()!;
          const file = await download(photo.url);
          if (file) {
            pending.push({ i, photo, file });
            return;
          }
          trace.push(`${labels[i]}: ${photo.source} download failed`);
        }
        open.delete(i); // out of candidates
      })
    );
    if (!pending.length) break;
    pending.sort((a, b) => a.i - b.i);
    const verdicts = await checkPhotos(
      keys.gemini,
      debate,
      pending.map((p) => ({
        label: labels[p.i],
        desc: items[p.i].desc,
        fromArticle: p.photo.source === "wikimedia",
        ...p.file,
      }))
    );
    if (!verdicts) return { picks, aborted: true, trace }; // AI unavailable - retry the debate later
    for (let k = 0; k < pending.length; k++) {
      if (!verdicts[k]) {
        trace.push(`${labels[pending[k].i]}: ${pending[k].photo.source} rejected`);
        continue;
      }
      const { i, photo, file } = pending[k];
      const url = await store(admin, file);
      if (!url) continue;
      picks[i] = { url, source: photo.source, credit: photo.credit };
      open.delete(i);
      await admin.from("image_cache").upsert({ key: cacheKeyFor(items[i], photo.source), ...picks[i]! });
    }
  }
  for (const i of open) if (!queues[i].length) trace.push(`${labels[i]}: no more candidates`);
  return { picks, aborted: false, trace };
}

Deno.serve(async (req: Request) => {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    // --- auth: internal secret or an admin user ---------------------------
    const secretHeader = req.headers.get("x-push-secret");
    if (secretHeader) {
      const { data: cfgRows } = await admin.rpc("get_push_config");
      const secret = (cfgRows as { secret: string }[] | null)?.[0]?.secret;
      if (!secret || secretHeader !== secret) return json({ error: "Forbidden" }, 403);
    } else {
      const jwt = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
      if (!jwt) return json({ error: "Missing Authorization header" }, 401);
      const { data: who } = await admin.auth.getUser(jwt);
      if (!who?.user) return json({ error: "Not authenticated" }, 401);
      const { data: profile } = await admin.from("profiles").select("is_admin").eq("id", who.user.id).single();
      if (!profile?.is_admin) return json({ error: "Admin only." }, 403);
    }

    const geminiKey = Deno.env.get("GEMINI_API_KEY");
    const pexelsKey = Deno.env.get("PEXELS_API_KEY") ?? undefined;
    if (!geminiKey) return json({ error: "GEMINI_API_KEY is not configured." }, 500);

    const body = (await req.json().catch(() => ({}))) as { ids?: string[] };
    let ids: string[];
    if (Array.isArray(body.ids) && body.ids.length) {
      ids = body.ids.slice(0, DEBATES_PER_RUN);
    } else {
      const { data } = await admin.rpc("photo_queue", { p_limit: DEBATES_PER_RUN });
      ids = ((data as string[] | null) ?? []).map((x) => (typeof x === "string" ? x : (x as { photo_queue: string }).photo_queue));
    }

    const report: { prompt: string; result: string; picks?: Record<string, string>; trace?: string[] }[] = [];
    for (const id of ids) {
      const { data: c } = await admin
        .from("comparisons")
        .select("id, prompt, post_type, categories(slug), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url, image_source)")
        .eq("id", id)
        .single<{
          id: string;
          prompt: string | null;
          post_type: string;
          categories: { slug: string } | null;
          comparison_options: { id: string; side: string; label: string; image_url: string | null; image_source: string | null }[];
        }>();
      if (!c) continue;
      const options = [...c.comparison_options].sort((a, b) => a.side.localeCompare(b.side));
      const now = new Date().toISOString();

      // Someone's own upload on any side? Leave the whole debate alone.
      const hasUpload = options.some(
        (o) => o.image_url && !o.image_url.includes("loremflickr.com") && !o.image_url.includes("/comparison-images/stock/")
      );
      if (hasUpload) {
        const stockOnes = options.filter((o) => o.image_url?.includes("loremflickr.com"));
        for (const o of stockOnes) await admin.from("comparison_options").update({ image_url: null, image_checked_at: now }).eq("id", o.id);
        report.push({ prompt: c.prompt ?? "", result: "has-upload" });
        continue;
      }

      let items: PlanItem[] | null;
      try {
        items = await plan(geminiKey, c.prompt ?? "", c.categories?.slug ?? "", options);
      } catch (e) {
        if (!(e instanceof RateLimited)) throw e;
        report.push({ prompt: c.prompt ?? "", result: "rate-limited - stopping this run" });
        break; // try again next run
      }
      if (!items) {
        report.push({ prompt: c.prompt ?? "", result: `plan-failed: ${lastAiIssue}` });
        continue; // untouched, retried next run
      }

      let picks: (Stored | null)[] = [];
      let trace: string[] = [];
      let limited = false;
      if (items.some((i) => i.kind === "none")) {
        picks = options.map(() => null);
      } else {
        try {
          const res = await matchDebate(
            admin,
            { gemini: geminiKey, pexels: pexelsKey },
            c.prompt ?? "",
            options.map((o) => o.label),
            items
          );
          if (res.aborted) {
            report.push({ prompt: c.prompt ?? "", result: `check-failed: ${lastAiIssue}` });
            continue; // untouched, retried next run
          }
          picks = res.picks;
          trace = res.trace;
        } catch (e) {
          if (!(e instanceof RateLimited)) throw e;
          limited = true;
        }
      }
      if (limited) {
        report.push({ prompt: c.prompt ?? "", result: "rate-limited - stopping this run" });
        break;
      }

      const complete = picks.length === options.length && picks.every(Boolean);
      for (let i = 0; i < options.length; i++) {
        const p = complete ? picks[i] : null;
        await admin
          .from("comparison_options")
          .update({ image_url: p?.url ?? null, image_source: p?.source ?? null, image_credit: p?.credit ?? null, image_checked_at: now })
          .eq("id", options[i].id);
      }
      report.push({
        prompt: c.prompt ?? "",
        result: complete ? "photos" : "text-only",
        picks: Object.fromEntries(options.map((o, i) => [o.label, picks[i] ? `${picks[i]!.source}` : `miss (${items![i].kind})`])),
        ...(complete ? {} : { trace: trace.slice(0, 12) }),
      });
    }

    const { data: left } = await admin.rpc("photo_queue", { p_limit: 50 });
    return json({ processed: report.length, report, remaining_at_least: (left as unknown[] | null)?.length ?? 0 });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
