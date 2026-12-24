// Security agent: secrets in the repo, dangerous functions, headers, redirects.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { reporter, APP } from "../lib.mjs";
import { sql } from "../stack.mjs";
const sh = (c, a) => { try { return execFileSync(c, a, { encoding: "utf8", maxBuffer: 5e7 }); } catch (e) { return e.stdout ?? ""; } };
export async function run() {
  const r = reporter("security");
  await r.check("No live secrets committed", "critical", async () => sh("git", ["grep", "-nIE", "(FLWSECK-[A-Za-z0-9]{8}|sb_secret_[A-Za-z0-9]{8}|AIza[0-9A-Za-z_-]{30}|sk_live_[A-Za-z0-9]{8}|BEGIN (RSA |EC )?PRIVATE KEY)", "--", ".", ":!qa"]).split("\n").filter(Boolean).map((l) => l.split(":").slice(0, 2).join(":")).join(", "));
  await r.check("Every public table has row security on", "critical", async () => sql("select string_agg(relname, ', ') from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity"));
  await r.check("Privileged functions pin their search_path", "high", async () => sql("select string_agg(proname, ', ') from pg_proc where prosecdef and pronamespace in ('public'::regnamespace,'private'::regnamespace) and not exists (select 1 from unnest(coalesce(proconfig,'{}')) x where x like 'search_path=%')"));
  await r.check("No known critical or high holes in shipped packages", "high", async () => { const j = JSON.parse(sh("npm", ["audit", "--omit=dev", "--json"]) || "{}"); if (!j.metadata) { r.note("Package audit skipped", "npm registry unavailable"); return ""; } return Object.values(j.vulnerabilities ?? {}).filter((v) => ["critical", "high"].includes(v.severity)).map((v) => `${v.name} (${v.severity})`).join(", "); });
  // One stray constant here breaks every save button on the pages that load the file, and only in a production build.
  await r.check("Server action files export only async functions", "high", async () => sh("git", ["grep", "-lE", '^"use server"', "--", "*.ts", "*.tsx"]).split("\n").filter(Boolean).filter((f) => /^export (?!async function |interface |type )/m.test(readFileSync(f, "utf8"))).join(", "));
  const h = (await fetch(APP, { redirect: "manual" })).headers;
  for (const k of ["x-content-type-options", "x-frame-options", "referrer-policy", "content-security-policy"]) await r.check(`Sends ${k}`, "medium", async () => !h.get(k) && "missing");
  await r.check("Browser function calls are limited to a signed-in allowlist", "critical", async () => {
    const hit = (fn) => fetch(`${APP}/api/fn/${fn}`, { method: "POST", body: "{}", headers: { "content-type": "application/json" }, redirect: "manual" }).then((x) => x.status);
    const bad = []; if (await hit("tell-me-about-me") !== 401) bad.push("signed-out call accepted"); for (const fn of ["delete-account", "flutterwave-webhook", "sports-sync", "send-push"]) if (await hit(fn) !== 404) bad.push(fn); return bad.join(", "); });
  await r.check("Sign-in can't bounce people to another site", "high", async () => { for (const p of ["//evil.test", "https://evil.test", "/\\evil.test"]) { const x = await fetch(`${APP}/auth/callback?next=${encodeURIComponent(p)}&code=x`, { redirect: "manual" }); const l = x.headers.get("location"); if (l && new URL(l, APP).host !== new URL(APP).host) return `${p} redirected to ${l}`; } });
  await r.check("Signed-out visitors can't open private pages", "critical", async () => { const bad = []; for (const p of ["/home", "/admin", "/profile/settings", "/notifications", "/saved"]) { const x = await fetch(APP + p, { redirect: "manual" }); if (x.status === 200) bad.push(p); } return bad.join(", "); });
  return r.results;
}
