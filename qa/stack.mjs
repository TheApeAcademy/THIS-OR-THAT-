// A throwaway copy of This or That's backend: real Postgres with every
// migration, real PostgREST (so RLS is genuinely exercised), and a small
// gateway standing in for Supabase Auth, Storage and Edge Functions.
// Nothing here can reach production, so the agents may attack it freely.
import { createServer } from "node:http";
import { spawn, execFileSync } from "node:child_process";
import { createHmac, randomUUID } from "node:crypto";
import { mkdirSync, existsSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const PORT = 54321, REST = 54322, DB = "tot_qa", SECRET = "qa-only-secret-qa-only-secret-qa-only";
export const URL_ = `http://127.0.0.1:${PORT}`;
const b64 = (o) => Buffer.from(typeof o === "string" ? o : JSON.stringify(o)).toString("base64url");
export function jwt(claims) {
  const body = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 86400, ...claims })}`;
  return `${body}.${createHmac("sha256", SECRET).update(body).digest("base64url")}`;
}
export const ANON = jwt({ role: "anon" });
export const PASSWORD = "qa-password-1";
export const USERS = {
  ada: "10000000-0000-4000-8000-000000000001", bayo: "10000000-0000-4000-8000-000000000002",
  mallory: "10000000-0000-4000-8000-000000000003", admin: "10000000-0000-4000-8000-000000000004", newbie: "10000000-0000-4000-8000-000000000005",
};
const email = (n) => `${n}@qa.test`;
export const sql = (q) => execFileSync("psql", ["-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-d", DB, "-c", q], { encoding: "utf8" }).trim();
export const tokenFor = (n) => jwt({ role: "authenticated", aud: "authenticated", sub: USERS[n], email: email(n), aal: "aal1", session_id: randomUUID(), amr: [{ method: "password", timestamp: 1 }] });

function seed() {
  const vals = Object.entries(USERS).map(([n, id]) => `('${id}','${email(n)}','{"username":"${n}_qa"}')`).join(",");
  sql(`insert into auth.users(id,email,raw_user_meta_data) values ${vals};
    set app.age_gate='on'; update public.profiles set age_verified_at=now(), terms_accepted_at=now(), birthdate='1999-07-30', onboarding_completed_at=now(), tour_completed_at=now()
      where id in ('${USERS.ada}','${USERS.bayo}','${USERS.mallory}','${USERS.admin}');
    update public.profiles set is_admin=true where id='${USERS.admin}';
    insert into public.comparisons(id,creator_id,prompt,category_id) values
      ('20000000-0000-4000-8000-000000000001','${USERS.ada}','Jollof: Nigerian or Ghanaian?',(select id from public.categories where slug='food')),
      ('20000000-0000-4000-8000-000000000003','${USERS.bayo}','Lagos or Abuja?',(select id from public.categories where slug='travel'));
    insert into public.comparison_options(id,comparison_id,side,label) values
      ('21000000-0000-4000-8000-00000000000a','20000000-0000-4000-8000-000000000001','a','Nigerian'),('21000000-0000-4000-8000-00000000000b','20000000-0000-4000-8000-000000000001','b','Ghanaian'),
      ('23000000-0000-4000-8000-00000000000a','20000000-0000-4000-8000-000000000003','a','Lagos'),('23000000-0000-4000-8000-00000000000b','20000000-0000-4000-8000-000000000003','b','Abuja');
    insert into public.comparisons(id,creator_id,prompt,expires_at,created_at) values ('20000000-0000-4000-8000-000000000002','${USERS.ada}','Already closed?',now()-interval '1 hour',now()-interval '2 days');
    insert into public.comparison_options(id,comparison_id,side,label) values
      ('22000000-0000-4000-8000-00000000000a','20000000-0000-4000-8000-000000000002','a','Yes'),('22000000-0000-4000-8000-00000000000b','20000000-0000-4000-8000-000000000002','b','No');
    update public.comparison_options set image_url='${URL_}/storage/v1/object/public/comparison-images/seed/'||id||'.svg' where image_url is not null and image_url<>'';`);
}
async function postgrest() {
  if (process.env.POSTGREST_BIN) return process.env.POSTGREST_BIN;
  const dir = join(tmpdir(), "tot-qa"), bin = join(dir, "postgrest");
  if (!existsSync(bin)) {
    if (process.platform !== "linux") throw new Error("Install PostgREST (brew install postgrest) and set POSTGREST_BIN to its path.");
    mkdirSync(dir, { recursive: true });
    const url = "https://github.com/PostgREST/postgrest/releases/download/v13.0.7/postgrest-v13.0.7-linux-static-x86-64.tar.xz";
    execFileSync("sh", ["-c", `curl -fsSL "${url}" | tar xJ -C "${dir}"`]); chmodSync(bin, 0o755);
  }
  return bin;
}
const userJson = (id) => {
  const r = sql(`select json_build_object('id',id,'aud','authenticated','role','authenticated','email',email,'email_confirmed_at',now(),'app_metadata',json_build_object('provider','email'),'user_metadata',raw_user_meta_data,'identities','[]'::json,'factors','[]'::json,'created_at',created_at,'updated_at',created_at) from auth.users where id='${id}'`);
  return r ? JSON.parse(r) : null;
};
const session = (id, mail) => {
  const access_token = jwt({ role: "authenticated", aud: "authenticated", sub: id, email: mail, aal: "aal1", session_id: randomUUID(), amr: [{ method: "password", timestamp: 1 }] });
  return { access_token, token_type: "bearer", expires_in: 86400, expires_at: Math.floor(Date.now() / 1000) + 86400, refresh_token: id, user: userJson(id) };
};
export const calls = []; // edge-function traffic, for assertions
export const state = { down: false }; // true = every request fails, as in an outage

export async function start({ quiet } = {}) {
  execFileSync("bash", ["supabase/tests/run_migrations.sh", DB], { stdio: quiet ? "ignore" : "inherit" });
  seed();
  const rest = spawn(await postgrest(), [], { stdio: "ignore", env: { ...process.env, PGRST_DB_URI: process.env.QA_DB_URI ?? `postgresql:///${DB}?host=/var/run/postgresql`, PGRST_DB_SCHEMAS: "public", PGRST_DB_ANON_ROLE: "anon", PGRST_JWT_SECRET: SECRET, PGRST_SERVER_PORT: String(REST), PGRST_LOG_LEVEL: "crit", PGRST_DB_MAX_ROWS: "1000" } });
  process.on("exit", () => rest.kill());
  const server = createServer(async (req, res) => {
    const u = new URL(req.url, URL_), chunks = [];
    for await (const c of req) chunks.push(c);
    const body = Buffer.concat(chunks);
    const cors = { "access-control-allow-origin": req.headers.origin ?? "*", "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*", "access-control-allow-methods": "*", "access-control-allow-credentials": "true", "access-control-expose-headers": "*" };
    // The real edge functions send no CORS headers, so neither does this.
    const isFn = u.pathname.startsWith("/functions/v1/");
    const send = (code, o, h = {}) => { res.writeHead(code, { "content-type": "application/json", ...(isFn ? {} : cors), ...h }); res.end(typeof o === "string" || Buffer.isBuffer(o) ? o : JSON.stringify(o)); };
    try {
      if (req.method === "OPTIONS") return send(200, {});
      if (state.down) return send(503, { message: "outage" });
      if (u.pathname.startsWith("/rest/v1")) {
        const headers = Object.fromEntries(Object.entries(req.headers).filter(([k]) => !["host", "connection", "content-length", "apikey"].includes(k)));
        if (headers.authorization === `Bearer ${ANON}`) delete headers.authorization;
        const r = await fetch(`http://127.0.0.1:${REST}${u.pathname.slice(8)}${u.search}`, { method: req.method, headers, body: ["GET", "HEAD"].includes(req.method) ? undefined : body });
        const h = Object.fromEntries([...r.headers].filter(([k]) => !["transfer-encoding", "connection", "content-encoding", "content-length"].includes(k)));
        res.writeHead(r.status, { ...h, ...cors }); return res.end(Buffer.from(await r.arrayBuffer()));
      }
      const token = req.headers.authorization?.replace(/^Bearer /i, "");
      const claims = token?.split(".")[1] ? JSON.parse(Buffer.from(token.split(".")[1], "base64url")) : {};
      if (u.pathname === "/auth/v1/token") {
        const j = JSON.parse(body || "{}");
        if (u.searchParams.get("grant_type") === "refresh_token") return send(200, session(j.refresh_token, ""));
        const id = sql(`select id from auth.users where email='${String(j.email).replace(/'/g, "''")}'`);
        return id && j.password === PASSWORD ? send(200, session(id, j.email)) : send(400, { code: 400, error_code: "invalid_credentials", msg: "Invalid login credentials" });
      }
      if (u.pathname === "/auth/v1/user") { const me = claims.sub && userJson(claims.sub); return me ? send(200, me) : send(401, { code: 401, msg: "no session" }); }
      if (u.pathname === "/auth/v1/verify") { const id = JSON.parse(body || "{}").token_hash; const me = Object.values(USERS).includes(id) && userJson(id); return me ? send(200, session(id, me.email)) : send(403, { code: 403, error_code: "otp_expired", msg: "expired" }); }
      if (u.pathname.startsWith("/auth/v1/")) return send(200, {});
      if (isFn) {
        const fn = u.pathname.split("/")[3], j = JSON.parse(body.length ? body : "{}"); calls.push({ fn, body: String(body) });
        // Passkeys: the browser's half is real (a virtual authenticator); the signature check itself lives in the edge function and isn't run here.
        const challenge = randomUUID().replace(/-/g, "");
        if (fn === "webauthn-register-options") return send(200, { options: { challenge, rp: { id: "localhost", name: "QA" }, user: { id: b64(claims.sub), name: "qa", displayName: "qa" }, pubKeyCredParams: [{ type: "public-key", alg: -7 }], authenticatorSelection: { residentKey: "required", userVerification: "preferred" } } });
        if (fn === "webauthn-register-verify") { sql(`insert into public.passkey_credentials(user_id,credential_id,public_key,device_label) values ('${claims.sub}','${j.response.id.replace(/[^\w-]/g, "")}','qa','QA device')`); return send(200, { success: true }); }
        if (fn === "webauthn-auth-options") return send(200, { options: { challenge, rpId: "localhost", allowCredentials: [], userVerification: "required" }, challengeRowId: randomUUID() });
        if (fn === "webauthn-auth-verify") { const id = sql(`select user_id from public.passkey_credentials where credential_id='${j.response.id.replace(/[^\w-]/g, "")}'`); return id ? send(200, { tokenHash: id }) : send(400, { error: "Passkey not recognized" }); }
        // Stands in for the AI: marks every string so the page can be checked for it.
        if (fn === "translate-content") {
          if (!claims.sub) return send(401, { error: "Not authenticated" });
          const id = String(j.id).replace(/[^0-9a-f-]/gi, "");
          const texts = j.kind === "debate"
            ? JSON.parse(sql(`select jsonb_build_object('prompt','[${j.lang}] '||c.prompt)||(select jsonb_object_agg(o.id,'[${j.lang}] '||o.label) from public.comparison_options o where o.comparison_id=c.id) from public.comparisons c where c.id='${id}'`))
            : { body: `[${j.lang}] ` + sql(`select body from public.comments where id='${id}'`) };
          return send(200, { source: j.kind === "debate" ? "en" : "fr", texts });
        }
        return send(200, { allowed: true, ok: true, blocked: [], results: [] });
      }
      if (u.pathname.startsWith("/storage/v1/object/public/")) {
        const hue = [...u.pathname].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
        return send(200, `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="hsl(${hue},55%,52%)"/><stop offset="1" stop-color="hsl(${(hue + 50) % 360},60%,28%)"/></linearGradient></defs><rect width="800" height="1000" fill="url(#g)"/></svg>`, { "content-type": "image/svg+xml" });
      }
      return send(404, { message: "not stubbed" });
    } catch (e) { send(500, { message: String(e) }); }
  });
  await new Promise((r) => server.listen(PORT, "127.0.0.1", r));
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`${URL_}/rest/v1/categories?select=id&limit=1`)).ok) break; } catch {} await new Promise((r) => setTimeout(r, 250)); }
  return { stop() { rest.kill(); server.close(); server.closeAllConnections?.(); } };
}
if (process.argv[1]?.endsWith("stack.mjs")) { await start(); console.log(`QA backend on ${URL_} (users: ${Object.keys(USERS).map(email).join(", ")}, password ${PASSWORD})`); }
