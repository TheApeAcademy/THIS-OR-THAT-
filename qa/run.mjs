// QA lead: brings up the backend and the app, sends every agent in, and
// writes one report. Usage: npm run qa            (everything)
//                           npm run qa -- api ui  (just those)
import { spawn, execFileSync } from "node:child_process";
import { writeFileSync, mkdirSync } from "node:fs";
import { start, URL_, ANON } from "./stack.mjs";
import { APP } from "./lib.mjs";
const ALL = ["api", "integrity", "security", "ui"], want = process.argv.slice(2).filter((a) => ALL.includes(a)), agents = want.length ? want : ALL, OUT = "qa/report";
mkdirSync(OUT, { recursive: true });
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: URL_, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON, NEXT_PUBLIC_SITE_URL: APP, QA_BUILD: "1" };
console.log("Backend…"); const stack = await start({ quiet: true });
let app;
if (agents.some((a) => ["ui", "security"].includes(a))) {
  if (!process.env.QA_SKIP_BUILD) { console.log("Building the app…"); // Async on purpose: the build fetches from the backend running in this process.
    await new Promise((ok, no) => spawn("npx", ["next", "build"], { env, stdio: ["ignore", "ignore", "inherit"] }).on("exit", (c) => (c ? no(new Error("next build failed")) : ok()))); }
  app = spawn("npx", ["next", "start", "-p", new URL(APP).port], { env, stdio: ["ignore", "ignore", "ignore"], detached: true });
  for (let i = 0; i < 80; i++) { try { await fetch(APP, { redirect: "manual" }); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }
}
const results = [];
try { for (const a of agents) { console.log(`\n${a} agent`); try { results.push(...await (await import(`./agents/${a}.mjs`)).run({ out: OUT })); } catch (e) { console.log("  crashed:", e.message); results.push({ agent: a, status: "fail", name: `${a} agent finished`, detail: e.stack, severity: "high" }); } } }
finally { stack.stop(); if (app) try { process.kill(-app.pid); } catch {} }
const rank = ["critical", "high", "medium", "low"], fails = results.filter((r) => r.status === "fail").sort((x, y) => rank.indexOf(x.severity) - rank.indexOf(y.severity)), passes = results.filter((r) => r.status === "pass"), notes = results.filter((r) => r.status === "note");
const blockers = fails.filter((f) => ["critical", "high"].includes(f.severity));
const md = [`# QA report: This or That`, ``, `${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC, commit \`${execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim()}\``, ``, `**${blockers.length ? `Not ready: ${blockers.length} launch blocker(s)` : "No launch blockers found"}.** ${passes.length} checks passed, ${fails.length} failed.`, ``,
  ...(fails.length ? ["## To fix", "", "| Severity | Agent | Check | What happened |", "|---|---|---|---|", ...fails.map((f) => `| ${f.severity} | ${f.agent} | ${f.name} | ${f.detail.replace(/\|/g, "\\|").replace(/\n/g, " ")} |`), ""] : []),
  ...(notes.length ? ["## Worth knowing", "", ...notes.map((n) => `- ${n.name}: ${n.detail}`), ""] : []), "## Passed", "", ...ALL.concat("accessibility").flatMap((a) => { const p = passes.filter((x) => x.agent === a); return p.length ? [`**${a}** (${p.length})`, "", ...p.map((x) => `- ${x.name}`), ""] : []; })].join("\n");
writeFileSync(`${OUT}/report.md`, md); writeFileSync(`${OUT}/report.json`, JSON.stringify(results, null, 2));
console.log(`\n${passes.length} passed, ${fails.length} failed, ${blockers.length} blocker(s). Report: ${OUT}/report.md`);
process.exit(blockers.length ? 1 : 0);
