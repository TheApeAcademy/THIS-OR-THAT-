/* eslint-disable @next/next/no-img-element */
import type { ReactNode } from "react";
import type { CardThemePalette } from "@/lib/cardThemes";
import { type CardFaceData, type CardStyle, CARD_BASE, mix, rgba, nameSize, clip, mrzLine } from "@/lib/cardStyles";

// The three card looks from "Card v2" in Claude Design, drawn once and used
// everywhere: the card page (u = container-relative units, so it scales to
// any width), and the Story / Post / link-preview images (u = pixels, drawn
// by next/og). Everything here is flex-only inline styles with no hooks,
// because next/og can only draw that.

export type Unit = (px: number) => number | string;

export interface CardFaceProps {
  style: CardStyle;
  back?: boolean;
  data: CardFaceData;
  palette: CardThemePalette;
  u: Unit;
  fonts: { sans: string; serif: string; mono: string };
  /** Emoji render on the web; next/og has no emoji font, so images skip them. */
  emoji?: boolean;
  /** Web only: replaces the photo in the Trading card window (3D avatar). */
  media?: ReactNode;
}

const INK = "#0b0b0d";

export function CardFace(props: CardFaceProps) {
  if (props.style === "passport") return <Passport {...props} />;
  if (props.style === "poster") return <Poster {...props} />;
  if (props.style === "split") return <Split {...props} />;
  return props.back ? <TradingBack {...props} /> : <TradingFront {...props} />;
}

function Photo({ src, name, u, w, h, radius, fonts, bg }: { src: string | null; name: string; u: Unit; w: number; h: number; radius: number; fonts: CardFaceProps["fonts"]; bg: string }) {
  const box = { width: u(w), height: u(h), borderRadius: u(radius), flexShrink: 0, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", backgroundImage: bg, position: "relative" as const };
  if (!src) {
    return (
      <div style={box}>
        <span style={{ fontFamily: fonts.sans, fontWeight: 600, fontSize: u(Math.min(w, h) * 0.42), color: "rgba(255,255,255,0.55)" }}>
          {(name.trim().charAt(0) || "?").toUpperCase()}
        </span>
      </div>
    );
  }
  const numeric = typeof u(w) === "number";
  return (
    <div style={box}>
      <img
        src={src}
        alt=""
        width={numeric ? (u(w) as number) : undefined}
        height={numeric ? (u(h) as number) : undefined}
        style={{ width: u(w), height: u(h), objectFit: "cover", objectPosition: "50% 35%" }}
      />
    </div>
  );
}

function Pill({ children, u, bg, fonts, mono }: { children: ReactNode; u: Unit; bg: string; fonts: CardFaceProps["fonts"]; mono?: boolean }) {
  return (
    <span
      style={{
        display: "flex",
        alignItems: "center",
        padding: mono ? `${px(u, 3)} ${px(u, 8)}` : `${px(u, 5)} ${px(u, 10)}`,
        borderRadius: u(999),
        background: bg,
        fontFamily: mono ? fonts.mono : fonts.sans,
        fontSize: u(mono ? 10.5 : 12),
        fontWeight: mono ? 500 : 600,
        letterSpacing: mono ? u(1.05) : 0,
      }}
    >
      {children}
    </span>
  );
}

// u() returns numbers for images; padding shorthands need "px" there.
function px(u: Unit, n: number) {
  const v = u(n);
  return typeof v === "number" ? `${v}px` : v;
}

function TradingFront({ data, palette, u, fonts, emoji, media }: CardFaceProps) {
  const W = CARD_BASE.trading.w;
  const H = CARD_BASE.trading.h;
  const top = data.showDna ? data.rows.slice(0, 3) : [];
  const stats = [
    data.streak > 0 ? `${data.streak}-DAY STREAK` : null,
    data.trivia && data.trivia.total > 0 ? `${data.trivia.correct}/${data.trivia.total} TRIVIA` : null,
    `${data.votes} ${data.votes === 1 ? "VOTE" : "VOTES"}`,
  ].filter(Boolean) as string[];
  return (
    <div
      style={{
        width: u(W), height: u(H), borderRadius: u(28), padding: px(u, 20), display: "flex", flexDirection: "column", color: "#fff",
        backgroundColor: INK,
        backgroundImage: `radial-gradient(circle at 100% 0%, ${rgba(palette.accent, 0.3)}, ${rgba(palette.accent, 0)} 45%), ${palette.gradient}`,
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.1)`,
        fontFamily: fonts.sans, overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ display: "flex", alignItems: "center", gap: u(6), opacity: 0.75 }}>
          <div style={{ width: u(7), height: u(7), borderRadius: u(4), background: "#fff" }} />
          <span style={{ fontFamily: fonts.mono, fontSize: u(10.5), letterSpacing: u(1.5) }}>THIS OR THAT</span>
        </div>
        {data.zodiac && <Pill u={u} bg="rgba(255,255,255,0.14)" fonts={fonts} mono>{data.zodiac.toUpperCase()}</Pill>}
      </div>
      <div style={{ display: "flex", marginTop: u(14), position: "relative" }}>
        {media ? (
          <div style={{ width: u(W - 40), height: u(270), borderRadius: u(22), overflow: "hidden", position: "relative", display: "flex", backgroundImage: palette.gradient }}>{media}</div>
        ) : (
          <Photo src={data.photo} name={data.name} u={u} w={W - 40} h={270} radius={22} fonts={fonts} bg={`linear-gradient(160deg, ${mix(palette.swatch, "#ffffff", 0.15)}, ${INK})`} />
        )}
      </div>
      <span style={{ marginTop: u(14), fontSize: u(nameSize(data.name, 30, 22, 13)), fontWeight: 700, letterSpacing: u(-0.9), lineHeight: 1.05, wordBreak: "break-word" }}>
        {data.name}
      </span>
      <span style={{ marginTop: u(4), fontSize: u(13), opacity: 0.65 }}>@{data.username}</span>
      {data.archetype && (
        <span style={{ marginTop: u(8), fontFamily: fonts.serif, fontStyle: "italic", fontSize: u(22), color: palette.accent, lineHeight: 1.1 }}>
          {data.archetype}
        </span>
      )}
      {top.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: u(6), marginTop: u(12) }}>
          {top.map((r) => (
            <Pill key={r.slug} u={u} bg="rgba(255,255,255,0.12)" fonts={fonts}>
              {emoji && r.emoji ? `${r.emoji} ` : ""}
              {r.label} {Math.round(r.pct)}%
            </Pill>
          ))}
        </div>
      )}
      <div
        style={{
          marginTop: "auto", display: "flex", justifyContent: "space-between", paddingTop: u(12), borderTop: "1px solid rgba(255,255,255,0.15)",
          fontFamily: fonts.mono, fontSize: u(10.5), letterSpacing: u(0.8), fontWeight: 500,
        }}
      >
        {stats.map((s) => (
          <span key={s}>{s}</span>
        ))}
      </div>
    </div>
  );
}

function TradingBack({ data, palette, u, fonts, emoji }: CardFaceProps) {
  const W = CARD_BASE.trading.w;
  const H = CARD_BASE.trading.h;
  const rows = data.rows.slice(0, 6);
  const max = Math.max(1, ...rows.map((r) => r.pct));
  const lead = data.rows[0];
  const top = lead && lead.percentile !== undefined && (lead.sampleSize ?? 0) >= 15 ? Math.max(1, 100 - Math.round(lead.percentile)) : null;
  const headline = clip(data.summary || data.bio || (data.archetype ? `${data.archetype}, in ${data.votes} votes.` : `${data.votes} votes in.`), 96);
  return (
    <div
      style={{
        width: u(W), height: u(H), borderRadius: u(28), padding: px(u, 20), display: "flex", flexDirection: "column", color: "#fff",
        backgroundColor: INK,
        backgroundImage: `radial-gradient(circle at 0% 100%, ${rgba(palette.accent, 0.22)}, ${rgba(palette.accent, 0)} 45%), ${palette.gradient}`,
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.1)`,
        fontFamily: fonts.sans, overflow: "hidden",
      }}
    >
      <span style={{ fontFamily: fonts.mono, fontSize: u(10.5), letterSpacing: u(1.5), opacity: 0.7 }}>
        PREFERENCE DNA · {data.votes} {data.votes === 1 ? "VOTE" : "VOTES"}
      </span>
      <span style={{ marginTop: u(6), fontSize: u(20), fontWeight: 700, letterSpacing: u(-0.4), lineHeight: 1.18 }}>{headline}</span>
      {!data.showDna ? (
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: u(14), opacity: 0.7 }}>
          {data.name} keeps their Preference DNA private.
        </div>
      ) : rows.length === 0 ? (
        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: u(14), opacity: 0.7 }}>
          A few more votes and the DNA shows up here.
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: u(15), marginTop: u(20) }}>
          {rows.map((r) => (
            <div key={r.slug} style={{ display: "flex", flexDirection: "column", gap: u(5) }}>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: u(13), fontWeight: 600 }}>
                <span>
                  {emoji && r.emoji ? `${r.emoji} ` : ""}
                  {r.label}
                </span>
                <span style={{ fontFamily: fonts.mono, fontSize: u(12), opacity: 0.8 }}>{Math.round(r.pct)}%</span>
              </div>
              <div style={{ display: "flex", height: u(6), borderRadius: u(3), background: "rgba(255,255,255,0.14)" }}>
                <div style={{ width: `${Math.max(3, (r.pct / max) * 100)}%`, height: u(6), borderRadius: u(3), background: palette.accent }} />
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ marginTop: "auto", display: "flex", alignItems: "flex-end", justifyContent: "space-between", paddingTop: u(12) }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {data.showDna && top !== null && lead && (
            <span style={{ fontFamily: fonts.mono, fontSize: u(10), letterSpacing: u(1.2), opacity: 0.6 }}>
              TOP {top}% FOR {lead.label.toUpperCase()}
            </span>
          )}
          <span style={{ marginTop: u(4), fontSize: u(12), opacity: 0.75 }}>Scan to compare with me</span>
        </div>
        {data.qr && (
          <div style={{ display: "flex", padding: px(u, 4), borderRadius: u(12), background: "#fff" }}>
            <img
              src={data.qr}
              alt="QR code to this card"
              width={typeof u(64) === "number" ? (u(64) as number) : undefined}
              height={typeof u(64) === "number" ? (u(64) as number) : undefined}
              style={{ width: u(64), height: u(64) }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function Passport({ data, palette, u, fonts }: CardFaceProps) {
  const W = CARD_BASE.passport.w;
  const H = CARD_BASE.passport.h;
  const ink = mix(palette.swatch, "#000000", 0.55);
  const soft = mix(palette.swatch, "#8a8a8a", 0.45);
  const tint = mix(palette.swatch, "#ffffff", 0.82);
  const rows = data.showDna ? data.rows : [];
  const kv: [string, string][] = [];
  if (rows[0]) kv.push(["TOP TASTE", `${rows[0].label.toUpperCase()} ${Math.round(rows[0].pct)}%`]);
  if (rows.length > 1) kv.push(["ALSO", rows.slice(1, 3).map((r) => r.label.toUpperCase()).join(" · ")]);
  if (data.streak > 0) kv.push(["STREAK", `${data.streak} ${data.streak === 1 ? "DAY" : "DAYS"}`]);
  if (data.trivia && data.trivia.total > 0) kv.push(["TRIVIA", `${data.trivia.correct} / ${data.trivia.total}${data.rank ? ` · #${data.rank}` : ""}`]);
  kv.push(["VOTES", String(data.votes)]);
  if (data.zodiac) kv.push(["SIGN", data.zodiac.toUpperCase()]);
  return (
    <div
      style={{
        width: u(W), height: u(H), borderRadius: u(24), padding: px(u, 20), display: "flex", flexDirection: "column", color: INK,
        backgroundColor: "#fff6ec",
        backgroundImage: `radial-gradient(circle at 100% 0%, ${rgba(mix(palette.swatch, "#ffffff", 0.6), 0.9)}, ${rgba(mix(palette.swatch, "#ffffff", 0.6), 0)} 55%), linear-gradient(135deg, #fff7ee, ${tint})`,
        fontFamily: fonts.sans, overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", fontFamily: fonts.mono, fontSize: u(10.5), letterSpacing: u(1.5), color: ink }}>
        <span>THIS OR THAT · TASTE PASSPORT</span>
        <span>NO. {data.serial}</span>
      </div>
      <div style={{ display: "flex", gap: u(18), marginTop: u(14), flex: 1, minHeight: 0 }}>
        <Photo src={data.photo} name={data.name} u={u} w={160} h={204} radius={18} fonts={fonts} bg={`linear-gradient(160deg, ${palette.swatch}, ${INK})`} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, minWidth: 0 }}>
          <span style={{ fontSize: u(nameSize(data.name, 28, 20, 14)), fontWeight: 700, letterSpacing: u(-0.9), lineHeight: 1.02, wordBreak: "break-word" }}>{data.name}</span>
          {data.archetype && (
            <span style={{ marginTop: u(4), fontFamily: fonts.serif, fontStyle: "italic", fontSize: u(21), lineHeight: 1.1, color: mix(palette.swatch, "#000000", 0.2) }}>{data.archetype}</span>
          )}
          <div style={{ display: "flex", flexDirection: "column", gap: u(5), marginTop: u(10) }}>
            {kv.slice(0, 5).map(([k, v]) => (
              <div key={k} style={{ display: "flex", gap: u(10), fontFamily: fonts.mono, fontSize: u(11.5) }}>
                <span style={{ width: u(72), flexShrink: 0, color: soft }}>{k}</span>
                <span style={{ fontWeight: 500 }}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <span style={{ marginTop: u(10), fontFamily: fonts.mono, fontSize: u(12), letterSpacing: u(1.6), color: ink, opacity: 0.85, whiteSpace: "nowrap", overflow: "hidden" }}>
        {mrzLine(data)}
      </span>
    </div>
  );
}

function Poster({ data, palette, u, fonts }: CardFaceProps) {
  const W = CARD_BASE.poster.w;
  const H = CARD_BASE.poster.h;
  const lead = data.showDna ? data.rows[0] : undefined;
  const word = lead ? `${lead.label.toLowerCase()}.` : "a secret.";
  const big = Math.min(46, Math.floor(300 / (Math.max(word.length, 5) * 0.55)));
  const body = clip(data.summary || data.bio || "", 120);
  const tiles: [string, string][] = [];
  if (data.streak > 0) tiles.push([String(data.streak), "DAY STREAK"]);
  if (data.trivia && data.trivia.total > 0) tiles.push([`${data.trivia.correct}/${data.trivia.total}`, "TRIVIA"]);
  if (data.rank) tiles.push([`#${data.rank}`, "RANK"]);
  tiles.push([String(data.votes), data.votes === 1 ? "VOTE" : "VOTES"]);
  return (
    <div
      style={{
        width: u(W), height: u(H), borderRadius: u(28), padding: px(u, 24), display: "flex", flexDirection: "column", color: "#fff",
        backgroundColor: INK,
        backgroundImage: `radial-gradient(circle at 0% 0%, ${rgba(palette.swatch, 0.95)}, ${rgba(palette.swatch, 0)} 55%), radial-gradient(circle at 100% 100%, ${rgba(palette.accent, 0.6)}, ${rgba(palette.accent, 0)} 55%)`,
        boxShadow: `inset 0 0 0 1px rgba(255,255,255,0.08)`,
        fontFamily: fonts.sans, overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: u(10) }}>
        <Photo src={data.photo} name={data.name} u={u} w={44} h={44} radius={22} fonts={fonts} bg={`linear-gradient(160deg, ${palette.swatch}, ${INK})`} />
        <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
          <span style={{ fontSize: u(15), fontWeight: 700, lineHeight: 1.15, wordBreak: "break-word" }}>{data.name}</span>
          <span style={{ fontSize: u(12), opacity: 0.7 }}>@{data.username}</span>
        </div>
      </div>
      <span style={{ marginTop: u(26), fontFamily: fonts.mono, fontSize: u(11), letterSpacing: u(1.5), opacity: 0.75 }}>MY TASTE IS</span>
      <div style={{ display: "flex", flexDirection: "column", marginTop: u(6), fontSize: u(big), fontWeight: 700, letterSpacing: u(-big * 0.05), lineHeight: 0.95 }}>
        {lead && <span>{Math.round(lead.pct)}%</span>}
        <span>{word}</span>
      </div>
      {data.archetype && (
        <span style={{ marginTop: u(12), fontFamily: fonts.serif, fontStyle: "italic", fontSize: u(24), lineHeight: 1.1 }}>{data.archetype}</span>
      )}
      {body && <span style={{ marginTop: u(10), fontSize: u(13), lineHeight: 1.45, opacity: 0.85 }}>{body}</span>}
      {data.showDna && data.rows.length > 1 && (
        <div style={{ display: "flex", flexDirection: "column", gap: u(8), marginTop: u(18) }}>
          {data.rows.slice(1, 4).map((r) => (
            <div key={r.slug} style={{ display: "flex", alignItems: "center", gap: u(10) }}>
              <span style={{ width: u(92), flexShrink: 0, fontFamily: fonts.mono, fontSize: u(10.5), letterSpacing: u(0.8), opacity: 0.8 }}>{r.label.toUpperCase()}</span>
              <div style={{ display: "flex", flex: 1, height: u(5), borderRadius: u(3), background: "rgba(255,255,255,0.14)" }}>
                <div style={{ width: `${Math.max(4, (r.pct / Math.max(1, data.rows[0].pct)) * 100)}%`, height: u(5), borderRadius: u(3), background: "#fff" }} />
              </div>
              <span style={{ width: u(30), textAlign: "right", fontFamily: fonts.mono, fontSize: u(10.5), opacity: 0.8 }}>{Math.round(r.pct)}%</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ marginTop: "auto", display: "flex", gap: u(6) }}>
        {tiles.slice(0, 3).map(([a, b]) => (
          <div key={b} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: `${px(u, 10)} 0`, borderRadius: u(14), background: "rgba(255,255,255,0.12)" }}>
            <span style={{ fontSize: u(18), fontWeight: 700 }}>{a}</span>
            <span style={{ fontFamily: fonts.mono, fontSize: u(9.5), letterSpacing: u(1), opacity: 0.75 }}>{b}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// "This or That" split card from the redesign: the two strongest tastes face
// off either side of you, then name, archetype and a stacked DNA bar.
function Split({ data, palette, u, fonts }: CardFaceProps) {
  const W = CARD_BASE.split.w;
  const H = CARD_BASE.split.h;
  const rows = data.showDna ? data.rows : [];
  const a = rows[0];
  const b = rows[1];
  const colors = [palette.swatch, "#ffffff", mix(palette.swatch, "#ffffff", 0.45), "#8e8e98"];
  const legend = rows.slice(0, 4);
  const total = Math.max(100, legend.reduce((n, r) => n + r.pct, 0));
  const stats: [string, string][] = [[String(data.votes), data.votes === 1 ? "VOTE" : "VOTES"]];
  if (data.trivia && data.trivia.total > 0) stats.push([`${data.trivia.correct}/${data.trivia.total}`, "TRIVIA"]);
  if (data.streak > 0) stats.push([String(data.streak), "-DAY STREAK"]);
  const side = (r: typeof a, label: string, right: boolean) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: right ? "flex-end" : "flex-start", color: right ? "#fff" : INK }}>
      <span style={{ fontFamily: fonts.mono, fontSize: u(10.5), letterSpacing: u(1.5), opacity: 0.7 }}>{label}</span>
      {r ? (
        <div style={{ display: "flex", alignItems: "baseline", marginTop: u(6) }}>
          <span style={{ fontSize: u(34), fontWeight: 800, letterSpacing: u(-1.6), lineHeight: 1 }}>{Math.round(r.pct)}</span>
          <span style={{ fontSize: u(17), fontWeight: 800 }}>%</span>
        </div>
      ) : (
        <span style={{ fontSize: u(30), fontWeight: 800, marginTop: u(6), lineHeight: 1 }}>?</span>
      )}
      <span style={{ fontSize: u(13.5), fontWeight: 600, marginTop: u(4) }}>{r ? clip(r.label, 14) : "Vote more"}</span>
    </div>
  );
  return (
    <div
      style={{
        width: u(W), height: u(H), borderRadius: u(26), padding: px(u, 20), display: "flex", flexDirection: "column", color: "#fff",
        backgroundColor: INK,
        backgroundImage: `radial-gradient(circle at 50% 100%, ${rgba(palette.swatch, 0.28)}, ${rgba(palette.swatch, 0)} 60%)`,
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)", fontFamily: fonts.sans, overflow: "hidden",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: u(4), fontSize: u(14), fontWeight: 700 }}>
          <span>this</span>
          <span style={{ fontFamily: fonts.serif, fontStyle: "italic", fontWeight: 400, color: palette.accent }}>or</span>
          <span>that</span>
        </div>
        <span style={{ fontFamily: fonts.mono, fontSize: u(9.5), letterSpacing: u(1.2), opacity: 0.55 }}>{`PREFERENCE DNA · Nº ${data.serial}`}</span>
      </div>
      <div style={{ display: "flex", position: "relative", marginTop: u(14), height: u(262), borderRadius: u(18), overflow: "hidden" }}>
        <div style={{ display: "flex", width: "50%", height: "100%", padding: px(u, 14), background: "#f4f4f5" }}>{side(a, "THIS", false)}</div>
        <div style={{ display: "flex", width: "50%", height: "100%", padding: px(u, 14), justifyContent: "flex-end", background: palette.swatch }}>{side(b, "THAT", true)}</div>
        <div style={{ position: "absolute", left: u(159), top: 0, width: u(2), height: u(262), background: INK, display: "flex" }} />
        <div style={{ position: "absolute", left: u(104), bottom: u(14), display: "flex" }}>
          <Photo src={data.photo} name={data.name} u={u} w={112} h={140} radius={56} fonts={fonts} bg={`linear-gradient(160deg, ${mix(palette.swatch, INK, 0.3)}, ${INK})`} />
        </div>
      </div>
      <span style={{ marginTop: u(18), fontSize: u(nameSize(data.name, 40, 24, 9)), fontWeight: 800, letterSpacing: u(-1.4), lineHeight: 1.02, wordBreak: "break-word" }}>{data.name}</span>
      {data.archetype && (
        <span style={{ marginTop: u(4), fontFamily: fonts.serif, fontStyle: "italic", fontSize: u(21), color: mix(palette.swatch, "#ffffff", 0.35) }}>{data.archetype}</span>
      )}
      {legend.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", marginTop: u(14) }}>
          <div style={{ display: "flex", gap: u(3), height: u(6), borderRadius: u(3), background: "rgba(255,255,255,0.1)", overflow: "hidden" }}>
            {legend.map((r, i) => (
              <div key={r.slug} style={{ display: "flex", width: `${(r.pct / total) * 100}%`, height: u(6), borderRadius: u(3), background: colors[i] }} />
            ))}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: u(10), marginTop: u(8), fontFamily: fonts.mono, fontSize: u(9.5), opacity: 0.75 }}>
            {legend.map((r, i) => (
              <div key={r.slug} style={{ display: "flex", alignItems: "center", gap: u(4) }}>
                <div style={{ display: "flex", width: u(7), height: u(7), borderRadius: u(2), background: colors[i] }} />
                <span>{`${clip(r.label, 10)} ${Math.round(r.pct)}%`}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div style={{ marginTop: "auto", paddingTop: u(12), borderTop: "1px solid rgba(255,255,255,0.1)", display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: fonts.mono, fontSize: u(9.5), letterSpacing: u(0.6) }}>
        <div style={{ display: "flex", gap: u(8) }}>
          {stats.map(([n, l]) => (
            <div key={l} style={{ display: "flex" }}>
              <span style={{ fontWeight: 700 }}>{n}</span>
              <span style={{ opacity: 0.55, marginLeft: l.startsWith("-") ? 0 : u(4) }}>{l}</span>
            </div>
          ))}
        </div>
        <span style={{ color: mix(palette.swatch, "#ffffff", 0.3) }}>{`@${data.username.toUpperCase()}`}</span>
      </div>
    </div>
  );
}
