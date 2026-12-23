import { URL_, ANON, tokenFor } from "./stack.mjs";
export const APP = process.env.QA_APP_URL ?? "http://localhost:3100";
export function reporter(agent) {
  const results = [];
  const add = (status, name, detail = "", severity = "medium") => { results.push({ agent, status, name, detail: String(detail).slice(0, 600), severity: status === "fail" ? severity : undefined }); console.log(`  ${status === "pass" ? "✓" : status === "fail" ? "✗" : "·"} ${name}${status === "pass" ? "" : `: ${String(detail).slice(0, 200)}`}`); };
  return {
    results, pass: (n, d) => add("pass", n, d), fail: (n, d, s) => add("fail", n, d, s), note: (n, d) => add("note", n, d),
    async check(name, severity, fn) { try { const bad = await fn(); bad ? add("fail", name, bad, severity) : add("pass", name); } catch (e) { add("fail", name, `check crashed: ${e.message}`, severity); } } };
}
export async function rest(who, path, { method = "GET", body, headers = {} } = {}) {
  const r = await fetch(`${URL_}/rest/v1/${path}`, { method, headers: { apikey: ANON, authorization: `Bearer ${who ? tokenFor(who) : ANON}`, "content-type": "application/json", prefer: "return=representation", ...headers }, body: body && JSON.stringify(body) });
  const t = await r.text(); let data; try { data = JSON.parse(t); } catch { data = t; }
  return { status: r.status, ok: r.ok, data };
}
export const rpc = (who, fn, body = {}) => rest(who, `rpc/${fn}`, { method: "POST", body });
