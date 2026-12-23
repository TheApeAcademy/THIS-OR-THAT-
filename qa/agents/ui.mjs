// UI agent: walks every main page on a phone, a tablet and a laptop, takes a
// screenshot, and reports what a user would trip over.
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { APP, reporter } from "../lib.mjs";
import { URL_, PASSWORD, sql } from "../stack.mjs";
const SIZES = { phone: [390, 844], tablet: [820, 1180], laptop: [1440, 900] };
const POLL = "20000000-0000-4000-8000-000000000001";
const PUBLIC = { landing: "/", login: "/login", signup: "/signup", explore: "/explore", poll: `/d/${POLL}`, topic: "/topic/afrobeats", rank: "/rank/ada_qa/all", terms: "/terms", privacy: "/privacy" };
const PRIVATE = { home: "/home", discover: "/discover", create: "/create", play: "/play", profile: "/profile", settings: "/profile/settings", card: "/card", groups: "/groups", duels: "/duels", duo: "/duo", predictions: "/predictions", notifications: "/notifications", search: "/search", saved: "/saved", feeds: "/feeds", comparison: `/comparison/${POLL}` };
export async function run({ out = "qa/report" } = {}) {
  const r = reporter("ui"), a = reporter("accessibility"); mkdirSync(`${out}/shots`, { recursive: true });
  const b = await chromium.launch(process.env.QA_CHROME ? { executablePath: process.env.QA_CHROME } : {});
  const violations = new Map();
  async function login(ctx, who) {
    const p = await ctx.newPage(); await p.goto(`${APP}/login`, { waitUntil: "networkidle" });
    await p.locator('input[type="email"], input[name="email"]').first().fill(`${who}@qa.test`); await p.locator('input[type="password"]').first().fill(PASSWORD);
    await p.keyboard.press("Enter"); await p.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 45000 }); await p.close();
  }
  for (const [size, [width, height]] of Object.entries(SIZES)) {
    const base = { viewport: { width, height }, deviceScaleFactor: 1, hasTouch: size !== "laptop", reducedMotion: "reduce", serviceWorkers: "block", timezoneId: "Africa/Lagos", locale: size === "laptop" ? "de-DE" : "en-NG" };
    const anon = await b.newContext(base), user = await b.newContext(base);
    let signedIn = false; await r.check(`${size}: sign in`, "critical", async () => { await login(user, "ada"); signedIn = true; });
    for (const [group, ctx] of [[PUBLIC, anon], [PRIVATE, user]]) {
      if (group === PRIVATE && !signedIn) continue;
      for (const [name, path] of Object.entries(group)) await r.check(`${size}: ${name}`, "high", async () => {
        const p = await ctx.newPage(), errs = [];
        p.on("pageerror", (e) => errs.push(`script error: ${e.message}`));
        p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|WebSocket|_vercel|vercel\.com|MIME type|realtime/i.test(m.text())) errs.push(`console: ${m.text().slice(0, 220)}`); });
        const res = await p.goto(APP + path, { waitUntil: "load", timeout: 60000 }); await p.waitForTimeout(1500);
        const bad = [];
        if (res.status() >= 400) bad.push(`HTTP ${res.status()}`);
        if (group === PUBLIC && !["login"].includes(name) && new URL(p.url()).pathname === "/login") bad.push("sends signed-out visitors to the login wall");
        const m = await p.evaluate(() => { const w = innerWidth, over = document.documentElement.scrollWidth - w;
          const wide = over > 1 ? [...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > w + 1).slice(0, 2).map((e) => `${e.tagName.toLowerCase()}.${String(e.className).slice(0, 50)}`) : [];
          const body = document.body.innerText; return { over, wide, broken: [...document.images].filter((i) => i.complete && !i.naturalWidth && i.src && getComputedStyle(i).display !== "none").length, empty: body.trim().length < 20, crash: /Something went wrong|Application error|unexpected error|ERROR 404/i.test(body) }; });
        if (m.over > 1) bad.push(`scrolls sideways by ${m.over}px (${m.wide.join(", ")})`);
        if (m.broken) bad.push(`${m.broken} broken image(s)`); if (m.empty) bad.push("page is blank"); if (m.crash) bad.push("shows an error screen");
        await p.screenshot({ path: `${out}/shots/${size}-${name}.png` });
        if (size === "phone") for (const v of (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations) if (["serious", "critical"].includes(v.impact)) { const k = violations.get(v.id) ?? { impact: v.impact, help: v.help, pages: [], ex: v.nodes[0]?.html.slice(0, 160) }; k.pages.push(`${name} (${v.nodes.length})`); violations.set(v.id, k); }
        await p.close(); return [...bad, ...new Set(errs)].join("; ");
      });
    }
    if (size === "phone" && signedIn) await r.check("phone: a person can vote and see the result", "critical", async () => {
      sql(`delete from public.votes where comparison_id='${POLL}' and user_id='10000000-0000-4000-8000-000000000001'`);
      const p = await user.newPage(); await p.goto(`${APP}/comparison/${POLL}`, { waitUntil: "networkidle" }); await p.getByText("Nigerian", { exact: true }).first().click(); await p.waitForTimeout(2500);
      await p.screenshot({ path: `${out}/shots/phone-after-vote.png` }); const seen = await p.locator("body").innerText(); await p.close();
      const n = sql(`select count(*) from public.votes where comparison_id='${POLL}' and user_id='10000000-0000-4000-8000-000000000001'`);
      return n !== "1" ? "the tap didn't store a vote" : !/%/.test(seen) && "no percentage shown after voting";
    });
    await anon.close(); await user.close();
  }
  await b.close();
  for (const [id, v] of violations) a.fail(v.help, `${id} on ${v.pages.join(", ")}. Example: ${v.ex}`, v.impact === "critical" ? "high" : "medium");
  if (!violations.size) a.pass("No serious accessibility problems on phone screens");
  return [...r.results, ...a.results];
}
