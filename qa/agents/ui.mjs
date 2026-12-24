// UI agent: walks every main page on a phone, a tablet and a laptop, takes a
// screenshot, and reports what a user would trip over.
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { APP, reporter } from "../lib.mjs";
import { PASSWORD, USERS, calls, sql, state } from "../stack.mjs";
const SIZES = { phone: [390, 844], tablet: [820, 1180], laptop: [1440, 900] };
const POLL = "20000000-0000-4000-8000-000000000001";
const PUBLIC = { landing: "/", login: "/login", signup: "/signup", explore: "/explore", poll: `/d/${POLL}`, topic: "/topic/afrobeats", rank: "/rank/ada_qa/all", terms: "/terms", privacy: "/privacy" };
const PRIVATE = { home: "/home", discover: "/discover", create: "/create", play: "/play", profile: "/profile", settings: "/profile/settings", card: "/card", groups: "/groups", duels: "/duels", duo: "/duo", predictions: "/predictions", notifications: "/notifications", search: "/search", saved: "/saved", feeds: "/feeds", comparison: `/comparison/${POLL}` };
export async function run({ out = "qa/report" } = {}) {
  const r = reporter("ui"), a = reporter("accessibility"); mkdirSync(`${out}/shots`, { recursive: true });
  const b = await chromium.launch(process.env.QA_CHROME ? { executablePath: process.env.QA_CHROME } : {});
  const violations = new Map();
  // Something still fading in reads as low contrast, so only what's there on a second look counts.
  async function audit(p) {
    const scan = async () => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations;
    const first = await scan(); if (!first.length) return first;
    await p.waitForTimeout(1500); return scan();
  }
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
        if (size === "phone") for (const v of await audit(p)) if (["serious", "critical"].includes(v.impact)) { const k = violations.get(v.id) ?? { impact: v.impact, help: v.help, pages: [], ex: v.nodes[0]?.html.slice(0, 160) }; k.pages.push(`${name} (${v.nodes.length})`); violations.set(v.id, k); }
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
    if (size === "laptop" && signedIn) {
      await r.check("Signing in is written to login history", "high", async () => sql(`select count(*) from public.user_sessions where user_id='${USERS.ada}'`) === "0" && "nothing recorded");
      await r.check("A passkey can be added, then used to sign in", "high", async () => {
        const ctx = await b.newContext(base); await login(ctx, "bayo"); const p = await ctx.newPage();
        const cdp = await ctx.newCDPSession(p); await cdp.send("WebAuthn.enable");
        await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
        await p.goto(`${APP}/profile/settings`, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Security" }).click(); await p.getByRole("button", { name: "Add a passkey" }).click(); await p.getByText("QA device").waitFor({ timeout: 10000 });
        const logins = () => Number(sql(`select count(*) from public.user_sessions where user_id='${USERS.bayo}'`)), before = logins();
        await ctx.clearCookies(); await p.goto(`${APP}/login?next=/saved`, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Sign in with a passkey" }).click();
        await p.waitForURL((u) => u.pathname === "/saved", { timeout: 15000 }); await ctx.close();
        return logins() !== before + 1 && `login history went from ${before} to ${logins()}`;
      });
      await r.check("AI and photo features reach their edge function", "high", async () => {
        const p = await user.newPage(); await p.goto(`${APP}/profile`, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Ask my AI" }).click(); await p.waitForTimeout(1500); await p.close();
        return !calls.some((c) => c.fn === "tell-me-about-me") && "the call never arrived";
      });
      await r.check("Debates and comments translate into the reader's language, and back", "high", async () => {
        const comment = "La cuisine nigériane est la meilleure et c'est pas un débat";
        sql(`insert into public.votes(user_id,comparison_id,option_id) values('${USERS.bayo}','${POLL}','21000000-0000-4000-8000-00000000000a') on conflict do nothing;
          insert into public.comments(comparison_id,option_id,user_id,body) values ('${POLL}','21000000-0000-4000-8000-00000000000a','${USERS.bayo}','${comment.replace(/'/g, "''")}')`);
        const bad = [], ctx = await b.newContext({ ...base, locale: "es-ES", storageState: await user.storageState() }), p = await ctx.newPage(), title = "Jollof: Nigerian or Ghanaian?";
        await p.goto(`${APP}/comparison/${POLL}`, { waitUntil: "networkidle" });
        await p.getByRole("button", { name: "Translate", exact: true }).first().click();
        await p.getByText("Translated from English · Show original").waitFor({ timeout: 10000 });
        if (!(await p.locator("body").innerText()).includes(`[es] ${title}`)) bad.push("the question didn't change");
        await p.getByText("Translated from English · Show original").click();
        if ((await p.locator("body").innerText()).includes(`[es] ${title}`)) bad.push("the original didn't come back");
        await ctx.close();
        // An English reader is offered the French comment, not the English debate.
        const en = await b.newContext({ ...base, locale: "en-GB", storageState: await user.storageState() }), q = await en.newPage(); await q.goto(`${APP}/comparison/${POLL}`, { waitUntil: "networkidle" });
        const n = await q.getByRole("button", { name: "Translate", exact: true }).count(); if (n !== 1) bad.push(`an English reader saw ${n} Translate buttons, expected 1: ${(await q.getByRole("button", { name: "Translate", exact: true }).evaluateAll((els) => els.map((e) => e.parentElement.innerText.slice(0, 80)))).join(" | ")}`);
        else { await q.getByRole("button", { name: "Translate", exact: true }).click(); await q.getByText("[en] La cuisine").waitFor({ timeout: 10000 }).catch(() => bad.push("the comment didn't change")); }
        await en.close(); return bad.join("; ");
      });
      await r.check("Report a problem reaches the report queue", "high", async () => {
        const p = await user.newPage(); await p.goto(`${APP}/profile/settings`, { waitUntil: "networkidle" }); await p.getByRole("button", { name: "Report a problem" }).click();
        await p.getByLabel("What went wrong?").fill("QA: the button is stuck"); await p.getByRole("button", { name: "Send", exact: true }).click(); await p.getByText("Got it, thanks.").waitFor({ timeout: 10000 }); await p.close();
        return sql("select count(*) from public.reports where target_type='app' and details='QA: the button is stuck'") !== "1" && "not stored";
      });
      await r.check("An outage says so instead of looking empty", "high", async () => {
        const p = await anon.newPage(), bad = []; state.down = true;
        try {
          await p.goto(`${APP}/explore`, { timeout: 60000 }); if (!/Couldn't load debates/.test(await p.locator("body").innerText())) bad.push("explore looks empty");
          const res = await p.goto(`${APP}/d/${POLL}`, { timeout: 60000 }); if (res.status() === 404 || !/didn't load|Couldn't load/i.test(await p.locator("body").innerText())) bad.push("a live debate claims not to exist");
          await p.goto(`${APP}/login`); await p.locator('input[name="email"]').fill("ada@qa.test"); await p.locator('input[name="password"]').fill(PASSWORD); await p.keyboard.press("Enter");
          await p.getByText("can't reach our servers").waitFor({ timeout: 30000 }).catch(() => bad.push("sign-in doesn't explain"));
        } finally { state.down = false; await p.close(); }
        return bad.join("; ");
      });
    }
    await anon.close(); await user.close();
  }
  await b.close();
  for (const [id, v] of violations) a.fail(v.help, `${id} on ${v.pages.join(", ")}. Example: ${v.ex}`, v.impact === "critical" ? "high" : "medium");
  if (!violations.size) a.pass("No serious accessibility problems on phone screens");
  return [...r.results, ...a.results];
}
