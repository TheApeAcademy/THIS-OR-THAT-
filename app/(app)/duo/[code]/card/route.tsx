import { ImageResponse } from "next/og";
import { createClient } from "@/lib/supabase/server";
import { shareCardFonts, toJpeg } from "@/lib/shareCard";
import { toOgDataUrl } from "@/lib/ogImage";
import { agreement, loadDuoItems, verdict, type DuoPerson, type DuoState } from "@/lib/duo";

// GET /duo/[code]/card - the 9:16 Story share of a Duo result (Together
// Mode.dc.html · Story share). Only the two people in the test can render it.
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const host = new URL(req.url).host;
  const supabase = await createClient();
  const { data: invite } = await supabase.rpc("duo_invite", { p_code: code });
  const t = invite?.[0];
  if (!t?.is_member) return new Response("Not found", { status: 404 });
  const { data: raw } = await supabase.rpc("duo_state", { p_test: t.test_id });
  const state = raw as unknown as DuoState | null;
  if (!state?.done || !state.partner) return new Response("Not found", { status: 404 });

  const items = await loadDuoItems(supabase, state.comparison_ids);
  const { pct, clashed } = agreement(state);
  const topics = clashed.slice(0, 2).map((cid) => items.find((i) => i.id === cid)?.prompt.replace(/\?$/, "") ?? "");
  const line = topics.length ? `We fight about: ${topics.join(" · ")}` : verdict(pct);
  const [a, b] = await Promise.all([toOgDataUrl(state.me.avatar, 240), toOgDataUrl(state.partner.avatar, 240)]);

  const face = (p: DuoPerson, src: string | null, color: string, shift: number) => (
    <div
      style={{
        width: 210, height: 210, borderRadius: 105, marginLeft: shift, background: color, border: "9px solid #0b0b0d",
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: 84, fontWeight: 600, color: "#0b0b0d", overflow: "hidden",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} width={192} height={192} style={{ objectFit: "cover" }} alt="" /> : p.username.charAt(0).toUpperCase()}
    </div>
  );

  const png = new ImageResponse(
    (
      <div
        style={{
          width: 1080, height: 1920, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          padding: 96, textAlign: "center", color: "#f4f4f6", fontFamily: "Sans",
          backgroundColor: "#0b0b0d",
          backgroundImage: "radial-gradient(circle at 50% 0%, rgba(255,92,138,0.9), rgba(255,92,138,0) 55%), radial-gradient(circle at 50% 100%, rgba(47,123,255,0.8), rgba(47,123,255,0) 55%)",
        }}
      >
        <div style={{ display: "flex" }}>
          {face(state.me, a, "#f2a23a", 0)}
          {face(state.partner, b, "#20c2b0", -54)}
        </div>
        <div style={{ marginTop: 40, fontFamily: "Mono", fontSize: 32, letterSpacing: 4, opacity: 0.8 }}>
          {`@${state.me.username} × @${state.partner.username}`.toUpperCase()}
        </div>
        <div style={{ fontSize: 312, fontWeight: 600, letterSpacing: -18, lineHeight: 0.95, marginTop: 12 }}>{`${pct}%`}</div>
        <div style={{ fontSize: 72, fontWeight: 600 }}>in sync</div>
        <div style={{ marginTop: 30, fontSize: 46, lineHeight: 1.35, maxWidth: 820, display: "flex", justifyContent: "center" }}>{line}</div>
        <div style={{ marginTop: 70, padding: "28px 52px", borderRadius: 999, background: "rgba(255,255,255,.14)", fontSize: 42, fontWeight: 600 }}>
          {`Test yours → ${host}/duo`}
        </div>
        <div style={{ marginTop: 30, fontFamily: "Mono", fontSize: 30, letterSpacing: 4, opacity: 0.7 }}>THIS OR THAT · DUO TEST</div>
      </div>
    ),
    { width: 1080, height: 1920, fonts: await shareCardFonts() }
  );
  const res = await toJpeg(png, 0);
  // A private result: never let a shared cache keep it.
  return new Response(res.body, { headers: { "Content-Type": res.headers.get("Content-Type") ?? "image/jpeg", "Cache-Control": "private, no-store" } });
}
