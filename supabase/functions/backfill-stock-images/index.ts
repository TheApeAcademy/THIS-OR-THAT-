import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

// Photo matcher: gives each debate option a photo of the actual thing.
// "Nutella vs Peanut butter" gets a jar of Nutella and a jar of peanut
// butter, not two random food photos.
//
//  1. Plan: the AI reads the whole debate (question + every option) and says,
//     per option, whether it's a NAMED thing (a person, brand, product, film,
//     place, team...) with its exact Wikipedia article, a GENERIC thing a
//     stock photo shows well, or NONE (years, "Agree" - a photo adds nothing).
//  2. Fetch: anything with a fitting Wikipedia article tries that article's
//     free-licence lead photo first, then a specific Pexels search.
//  3. Check: AI vision confirms each candidate really shows the thing before
//     it's used. Wrong pick -> next candidate.
//  Both AI steps are batched (one plan call for the whole run, ~12 photos per
//  vision call), so the free AI quota stretches across far more debates.
//  4. All-or-nothing per debate: a card with one photo and one blank side
//     looks broken, so if any side can't be matched the debate goes
//     text-only (which the feed handles).
//
// Photos are re-hosted in our bucket with a credit line (Wikimedia licences
// require attribution; Pexels asks for it). Results are cached per thing, so
// "Burna Boy" is looked up once across every debate.
//
// Callers: the scheduled job (x-push-secret) or an admin (JWT).

const DEBATES_PER_RUN = 10;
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

const PLAN_PROMPT = `You pick photos for a debate app. For every option of every debate below, decide how to illustrate it.

{{DEBATES}}

For EACH option return:
- "side": the option's letter
- "kind": "named" if it is a specific real person, brand, product, film, show, game, team, league, vehicle model, place, landmark, planet, artwork or event; "generic" if it is an everyday thing, food, animal, activity or idea a photo can show; "none" if no photo can represent it (years, numbers, "Agree"/"Disagree", abstract phrases).
- "wiki": the exact title of the English Wikipedia article whose main photo shows this option (e.g. "Nutella", "Burna Boy", "Lexus RX", "Pizza", "Sneakers", "Beach"); null if no article's photo would show it well (e.g. "Sweet", "Being early"). Use the debate's context to pick the right meaning (in a food debate "Boli" is roasted plantain).
- "query": a 2-5 word stock-photo search that shows exactly this option in this debate's context (e.g. "Nutella jar", "woman jogging sunrise"). Never just a category word.
- "desc": what the photo must clearly show, under 12 words.

Reply with JSON only: {"debates":[{"n":1,"options":[{"side":"a","kind":"named","wiki":"...","query":"...","desc":"..."}]}]}`;

interface DebateIn {
  prompt: string;
  category: string;
  options: { side: string; label: string }[];
}

/** One AI call plans a whole batch of debates. Index-aligned; null = not planned. */
async function planBatch(key: string, debates: DebateIn[]): Promise<(PlanItem[] | null)[]> {
  const listing = debates
    .map(
      (d, n) =>
        `Debate ${n + 1} (${d.category || "general"}): "${d.prompt || "just pick one"}"\n` +
        d.options.map((o) => `  ${o.side}) ${o.label}`).join("\n")
    )
    .join("\n\n");
  const text = PLAN_PROMPT.replace("{{DEBATES}}", listing);
  let got: { n?: number; options?: PlanItem[] }[] | undefined;
  let limited = 0;
  for (const model of MODELS) {
    const raw = await gemini(model, key, [{ text }], 60000);
    if (raw === RATE) {
      limited++;
      continue;
    }
    const out = raw as { debates?: { n?: number; options?: PlanItem[] }[] } | null;
    if (Array.isArray(out?.debates) && out!.debates.length) {
      got = out!.debates;
      break;
    }
  }
  if (!got) {
    if (limited === MODELS.length) throw new RateLimited(lastAiIssue);
    return debates.map(() => null);
  }
  return debates.map((d, n) => {
    const entry = got!.find((x) => Number(x?.n) === n + 1) ?? got![n];
    const items = Array.isArray(entry?.options) ? entry!.options : null;
    if (!items) return null;
    return d.options.map((o) => {
      const it = items.find((x) => x?.side === o.side);
      const kind: Kind = it?.kind === "named" || it?.kind === "generic" || it?.kind === "none" ? it.kind : "generic";
      return {
        side: o.side,
        kind,
        wiki: kind !== "none" && typeof it?.wiki === "string" && it.wiki.trim() ? it.wiki.trim() : null,
        query: (typeof it?.query === "string" && it.query.trim()) || o.label,
        desc: (typeof it?.desc === "string" && it.desc.trim()) || o.label,
      };
    });
  });
}

interface Pending {
  debate: string;
  label: string;
  desc: string;
  bytes: ArrayBuffer;
  mime: string;
  trusted: boolean; // lead photo of a named thing's own article
}

const CHECK_BATCH = 12;

/** Vision check, many photos (from many debates) per call. null = AI unavailable. */
async function checkPhotos(key: string, pending: Pending[]): Promise<boolean[] | null> {
  const verdicts: boolean[] = [];
  for (let at = 0; at < pending.length; at += CHECK_BATCH) {
    const chunk = pending.slice(at, at + CHECK_BATCH);
    // A named thing's own encyclopedia photo already has its identity settled
    // (and vision models won't vouch for who a person is), so those are only
    // checked for being a usable, safe photo.
    const lines = chunk
      .map((p, i) =>
        p.trusted
          ? `Image ${i + 1}: an already-verified photo. Do NOT try to identify any person or thing in it - just answer true if it is a real, reasonably clear photo.`
          : `Image ${i + 1}: for the debate "${p.debate || "which one?"}", should clearly show "${p.label}" - ${p.desc}`
      )
      .join("\n");
    const text = `Each image below will illustrate one option in a debate app.
${lines}
For each image answer true or false. Always false if it is mainly text, a logo on a blank background, a map, a diagram, a flag, or has nudity, gore or anything unsuitable for teenagers. Otherwise true when it fits its line above.
Reply with JSON only: {"matches":[true,false,...]} in image order.`;
    const parts: unknown[] = [{ text }];
    for (const p of chunk) parts.push({ inline_data: { mime_type: p.mime, data: toBase64(p.bytes) } });
    let limited = 0;
    let ok: boolean[] | null = null;
    for (const model of MODELS) {
      const raw = await gemini(model, key, parts, 60000);
      if (raw === RATE) {
        limited++;
        continue;
      }
      const out = raw as { matches?: unknown[] } | null;
      if (Array.isArray(out?.matches) && out!.matches.length === chunk.length) {
        ok = out!.matches.map((m) => m === true);
        break;
      }
    }
    if (!ok) {
      if (limited === MODELS.length) throw new RateLimited(lastAiIssue);
      return null;
    }
    verdicts.push(...ok);
  }
  return verdicts;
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

interface Opt {
  d: number; // debate index
  i: number; // option index within the debate
  label: string;
  item: PlanItem;
  queue: Photo[];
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

    type Row = {
      id: string;
      prompt: string | null;
      categories: { slug: string } | null;
      comparison_options: { id: string; side: string; label: string; image_url: string | null }[];
    };
    const report: { prompt: string; result: string; picks?: Record<string, string>; trace?: string[] }[] = [];
    const now = new Date().toISOString();

    // --- load; debates with someone's own upload are left alone -----------
    const debates: { row: Row; options: Row["comparison_options"] }[] = [];
    for (const id of ids) {
      const { data: c } = await admin
        .from("comparisons")
        .select("id, prompt, categories(slug), comparison_options!comparison_options_comparison_id_fkey(id, side, label, image_url)")
        .eq("id", id)
        .single<Row>();
      if (!c) continue;
      const options = [...c.comparison_options].sort((a, b) => a.side.localeCompare(b.side));
      const hasUpload = options.some(
        (o) => o.image_url && !o.image_url.includes("loremflickr.com") && !o.image_url.includes("/comparison-images/stock/")
      );
      if (hasUpload) {
        for (const o of options.filter((o) => o.image_url?.includes("loremflickr.com")))
          await admin.from("comparison_options").update({ image_url: null, image_checked_at: now }).eq("id", o.id);
        report.push({ prompt: c.prompt ?? "", result: "has-upload" });
        continue;
      }
      debates.push({ row: c, options });
    }

    const finish = async (d: number, picks: (Stored | null)[] | null, trace: string[] = []) => {
      const { row, options } = debates[d];
      const complete = !!picks && picks.length === options.length && picks.every(Boolean);
      await Promise.all(
        options.map((o, i) => {
          const p = complete ? picks![i] : null;
          return admin
            .from("comparison_options")
            .update({ image_url: p?.url ?? null, image_source: p?.source ?? null, image_credit: p?.credit ?? null, image_checked_at: now })
            .eq("id", o.id);
        })
      );
      report.push({
        prompt: row.prompt ?? "",
        result: complete ? "photos" : picks ? "text-only" : "no-photo-fits",
        ...(picks ? { picks: Object.fromEntries(options.map((o, i) => [o.label, picks[i] ? picks[i]!.source : "miss"])) } : {}),
        ...(complete || !trace.length ? {} : { trace: trace.slice(0, 8) }),
      });
    };

    // --- 1. plan every debate in one AI call ------------------------------
    let plans: (PlanItem[] | null)[];
    try {
      plans = debates.length
        ? await planBatch(
            geminiKey,
            debates.map(({ row, options }) => ({ prompt: row.prompt ?? "", category: row.categories?.slug ?? "", options }))
          )
        : [];
    } catch (e) {
      if (!(e instanceof RateLimited)) throw e;
      return json({ processed: 0, report, stopped: `rate limited: ${lastAiIssue}` });
    }

    // --- 2. candidates: cache, then Wikipedia, then Pexels -----------------
    const picks: (Stored | null)[][] = debates.map(({ options }) => options.map(() => null));
    const traces: string[][] = debates.map(() => []);
    const live = new Set<number>(); // debates still being matched
    const opts: Opt[] = [];
    for (let d = 0; d < debates.length; d++) {
      const plan = plans[d];
      if (!plan) {
        report.push({ prompt: debates[d].row.prompt ?? "", result: `plan-failed: ${lastAiIssue}` }); // untouched, retried later
        continue;
      }
      if (plan.some((p) => p.kind === "none")) {
        await finish(d, null);
        continue;
      }
      live.add(d);
      plan.forEach((item, i) => opts.push({ d, i, label: debates[d].options[i].label, item, queue: [] }));
    }

    await Promise.all(
      opts.map(async (o) => {
        for (const k of [o.item.wiki ? `wiki:${o.item.wiki.toLowerCase()}` : null, `q:${o.item.query.toLowerCase()}`]) {
          if (!k) continue;
          const hit = await cached(admin, k);
          if (hit) {
            picks[o.d][o.i] = hit;
            return;
          }
        }
        if (o.item.wiki) {
          const w = await wikiPhoto(o.item.wiki);
          if (w) o.queue.push(w);
        }
        if (pexelsKey) o.queue.push(...(await pexelsPhotos(o.item.query, pexelsKey)));
        if (!o.queue.length) traces[o.d].push(`${o.label}: no candidates (wiki=${o.item.wiki ?? "-"})`);
      })
    );

    // --- 3. up to 3 rounds: next candidate for every open option, checked together
    let stopped = "";
    const open = () => opts.filter((o) => live.has(o.d) && !picks[o.d][o.i]);
    for (let round = 0; round < 3 && open().length; round++) {
      const pending: { o: Opt; photo: Photo; file: { bytes: ArrayBuffer; mime: string } }[] = [];
      await Promise.all(
        open().map(async (o) => {
          while (o.queue.length) {
            const photo = o.queue.shift()!;
            const file = await download(photo.url);
            if (file) {
              pending.push({ o, photo, file });
              return;
            }
            traces[o.d].push(`${o.label}: ${photo.source} download failed`);
          }
        })
      );
      // An option with nothing left sinks its whole debate (all-or-nothing).
      for (const o of open()) if (!pending.some((p) => p.o === o)) {
        traces[o.d].push(`${o.label}: out of candidates`);
        live.delete(o.d);
        await finish(o.d, picks[o.d], traces[o.d]);
      }
      const toCheck = pending.filter((p) => live.has(p.o.d));
      if (!toCheck.length) break;

      let verdicts: boolean[] | null;
      try {
        verdicts = await checkPhotos(
          geminiKey,
          toCheck.map(({ o, photo, file }) => ({
            debate: debates[o.d].row.prompt ?? "",
            label: o.label,
            desc: o.item.desc,
            trusted: photo.source === "wikimedia" && o.item.kind === "named",
            ...file,
          }))
        );
      } catch (e) {
        if (!(e instanceof RateLimited)) throw e;
        verdicts = null;
        stopped = `rate limited: ${lastAiIssue}`;
      }
      if (!verdicts) {
        // AI unavailable: leave unfinished debates untouched for the next run.
        for (const d of live) report.push({ prompt: debates[d].row.prompt ?? "", result: `check-failed: ${stopped || lastAiIssue}` });
        live.clear();
        break;
      }
      await Promise.all(
        toCheck.map(async ({ o, photo, file }, k) => {
          if (!verdicts![k]) {
            traces[o.d].push(`${o.label}: ${photo.source} rejected`);
            return;
          }
          const url = await store(admin, file);
          if (!url) return;
          picks[o.d][o.i] = { url, source: photo.source, credit: photo.credit };
          const key = photo.source === "wikimedia" ? `wiki:${o.item.wiki!.toLowerCase()}` : `q:${o.item.query.toLowerCase()}`;
          await admin.from("image_cache").upsert({ key, ...picks[o.d][o.i]! });
        })
      );
    }
    for (const d of live) await finish(d, picks[d], traces[d]);

    const { data: left } = await admin.rpc("photo_queue", { p_limit: 50 });
    return json({ processed: report.length, report, remaining_at_least: (left as unknown[] | null)?.length ?? 0, ...(stopped ? { stopped } : {}) });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
});
