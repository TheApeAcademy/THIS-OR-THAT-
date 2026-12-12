"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { answerDuoAction, duoStateAction, nudgeDuoAction } from "@/lib/actions/duo";
import { PACK_STYLE, agreement, verdict, type DuoItem, type DuoState } from "@/lib/duo";

// Together Mode.dc.html: invite → answer blind → waiting → result.

const OPTION_BG = ["linear-gradient(150deg,#20c2b0,#0c4a44)", "linear-gradient(150deg,#ff5c8a,#6a1836)", "linear-gradient(150deg,#8b6cff,#3a2380)", "linear-gradient(150deg,#f2a23a,#7a4410)"];
const shell = "mx-auto flex min-h-[calc(100dvh-120px)] w-full max-w-[560px] flex-col gap-4 px-5 pb-[calc(var(--safe-bottom)+110px)] pt-5";

function Pair({ a, b, size, dimB }: { a: { username: string; avatar: string | null }; b: { username: string; avatar: string | null } | null; size: number; dimB?: boolean }) {
  return (
    <span className="flex">
      <span className="rounded-full ring-[3px] ring-background">
        <Avatar src={a.avatar} name={a.username} size={size} />
      </span>
      <span className={clsx("rounded-full ring-[3px] ring-background", dimB && "opacity-45")} style={{ marginLeft: -size * 0.28 }}>
        {b ? (
          <Avatar src={b.avatar} name={b.username} size={size} />
        ) : (
          <span className="flex items-center justify-center rounded-full bg-surface-2 text-text-muted" style={{ width: size, height: size, fontSize: size * 0.4 }}>
            ?
          </span>
        )}
      </span>
    </span>
  );
}

export function DuoRoom({ initial, items, siteUrl }: { initial: DuoState; items: DuoItem[]; siteUrl: string }) {
  const [state, setState] = useState(initial);
  const [inviting, setInviting] = useState(!initial.partner && initial.my_count === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const link = `${siteUrl}/duo/${state.code}`;
  const next = items.find((i) => !state.my_answers[i.id]);
  const finished = !next;

  // Waiting on them (or on someone to join): check back every 15s.
  useEffect(() => {
    if (state.done || (!finished && !inviting)) return;
    const t = setInterval(async () => {
      const res = await duoStateAction(state.id);
      if (res.ok) setState(res.data);
    }, 15000);
    return () => clearInterval(t);
  }, [state.done, state.id, finished, inviting]);

  const answer = async (optionId: string) => {
    if (!next || busy) return;
    setBusy(true);
    setError(null);
    setState((s) => ({ ...s, my_answers: { ...s.my_answers, [next.id]: optionId }, my_count: s.my_count + 1 }));
    const res = await answerDuoAction(state.id, next.id, optionId);
    if (res.ok) setState(res.data);
    else {
      setError(res.error);
      setState((s) => {
        const mine = { ...s.my_answers };
        delete mine[next.id];
        return { ...s, my_answers: mine, my_count: s.my_count - 1 };
      });
    }
    setBusy(false);
  };

  if (state.done) return <DuoResult state={state} items={items} siteUrl={siteUrl} />;

  if (inviting || (finished && !state.partner)) {
    return <DuoInvite state={state} link={link} answered={finished} onStart={() => setInviting(false)} />;
  }

  const partner = state.partner;
  if (finished && partner) {
    const nudge = async () => {
      setBusy(true);
      const res = await nudgeDuoAction(state.id);
      setNote(res.ok ? `Nudged @${partner.username}` : res.error);
      setBusy(false);
    };
    return (
      <div className={shell}>
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <Pair a={state.me} b={partner} size={84} dimB />
          <p className="mt-2 text-[28px] font-semibold tracking-[-0.03em] text-text-primary">You’re done.</p>
          <p className="max-w-[280px] text-[15px] leading-[1.45] text-text-secondary">
            Waiting on <b className="text-text-primary">@{partner.username}</b>. They’ve answered {state.partner_count} of 10. We’ll ping you the second they finish.
          </p>
          <div className="h-1.5 w-[220px] rounded-full bg-border">
            <div className="h-1.5 rounded-full bg-[#20c2b0]" style={{ width: `${state.partner_count * 10}%` }} />
          </div>
        </div>
        {note && <p className="text-center text-[13px] text-text-secondary">{note}</p>}
        <div className="flex flex-col gap-2.5">
          <Button className="w-full" onClick={nudge} disabled={busy}>
            Nudge @{partner.username}
          </Button>
          <Link
            href="/home"
            className="tap-scale inline-flex h-12 w-full items-center justify-center rounded-full border border-border-strong text-[15px] font-semibold text-text-primary"
          >
            Play the feed while you wait
          </Link>
        </div>
      </div>
    );
  }

  const index = items.findIndex((i) => i.id === next!.id);
  const answered = Object.keys(state.my_answers).length;
  return (
    <div className={shell}>
      <div>
        <div className="flex items-center gap-2.5">
          <Pair a={state.me} b={partner} size={30} />
          <span className="text-[14px] font-semibold text-text-primary">{partner ? `Duo with @${partner.username}` : "Duo test"}</span>
          <span className="ml-auto font-mono text-[12px] text-text-secondary">{answered} / 10</span>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-border">
          <div className="h-1.5 rounded-full transition-[width]" style={{ width: `${answered * 10}%`, background: "linear-gradient(90deg,#ff5c8a,var(--accent))" }} />
        </div>
      </div>
      <p className="mt-2 font-mono text-[10.5px] uppercase tracking-[0.1em] text-text-muted">
        {state.pack_name} · {index + 1} of 10
      </p>
      <p className="text-[28px] font-semibold leading-[1.1] tracking-[-0.03em] text-text-primary">{next!.prompt}</p>
      <div className="flex min-h-[300px] flex-1 flex-col gap-2.5">
        {next!.options.map((o, i) => (
          <button
            key={o.id}
            type="button"
            disabled={busy}
            onClick={() => answer(o.id)}
            className="tap-scale relative flex flex-1 items-end overflow-hidden rounded-[22px] p-4 text-left text-[22px] font-bold text-white"
            style={{ background: OPTION_BG[i % OPTION_BG.length] }}
          >
            {o.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={o.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-55" />
            )}
            <span className="relative drop-shadow">{o.label}</span>
          </button>
        ))}
      </div>
      {error && <p className="text-center text-[13px] text-danger">{error}</p>}
      <p className="text-center text-[12.5px] text-text-muted">No counts, no partner picks. Just you.</p>
    </div>
  );
}

function DuoInvite({ state, link, answered, onStart }: { state: DuoState; link: string; answered: boolean; onStart: () => void }) {
  const [copied, setCopied] = useState(false);
  const text = `How in sync are we, really? Take my Duo test (${state.pack_name} pack)`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the link is on screen to copy by hand */
    }
  };
  const more = async () => {
    if (navigator.share) await navigator.share({ text, url: link }).catch(() => {});
    else copy();
  };
  const shares = [
    { name: "WhatsApp", glyph: "W", bg: "#1faa59", href: `https://wa.me/?text=${encodeURIComponent(`${text} ${link}`)}` },
    { name: "Instagram", glyph: "IG", bg: "#c13584", onClick: more },
    { name: "Messages", glyph: "✉", bg: "var(--accent)", href: `sms:?&body=${encodeURIComponent(`${text} ${link}`)}` },
    { name: "More", glyph: "•••", bg: "var(--border-strong)", onClick: more },
  ];
  return (
    <div className={shell}>
      <div className="rounded-[24px] p-[18px] text-white" style={{ background: PACK_STYLE[state.pack] ?? PACK_STYLE.random }}>
        <p className="font-mono text-[10.5px] tracking-[0.12em] opacity-85">{state.pack_name.toUpperCase()} PACK · 10 DEBATES</p>
        <p className="mt-2 text-[24px] font-bold leading-[1.1] tracking-[-0.03em]">
          {answered ? "You’re done. Now send it to your person." : "Send it to your person. Find out who’s actually right."}
        </p>
      </div>
      <p className="label-mono mt-1.5 text-text-muted">Send it to</p>
      <div className="flex justify-between px-1.5">
        {shares.map((s) => {
          const inner = (
            <>
              <span aria-hidden="true" className="flex h-[54px] w-[54px] items-center justify-center rounded-full text-[18px] font-bold text-white" style={{ background: s.bg }}>
                {s.glyph}
              </span>
              {s.name}
            </>
          );
          const cls = "tap-scale flex flex-col items-center gap-1.5 text-[12px] text-text-secondary";
          return s.href ? (
            <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer" className={cls}>
              {inner}
            </a>
          ) : (
            <button key={s.name} type="button" onClick={s.onClick} className={cls}>
              {inner}
            </button>
          );
        })}
      </div>
      <div className="flex items-center gap-2.5 rounded-full border border-border-strong bg-surface py-1.5 pl-4 pr-1.5">
        <span className="min-w-0 flex-1 truncate font-mono text-[13px] text-text-secondary">{link.replace(/^https?:\/\//, "")}</span>
        <button type="button" onClick={copy} className="tap-scale h-[38px] rounded-full bg-text-primary px-4 text-[14px] font-semibold text-background">
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="flex gap-2.5 rounded-[16px] bg-surface-raised p-3.5">
        <span aria-hidden="true" className="text-accent">
          ◐
        </span>
        <p className="text-[13px] leading-[1.45] text-text-secondary">
          <b className="text-text-primary">They answer blind.</b> Neither of you sees the other’s picks until you’re both done.
        </p>
      </div>
      <div className="mt-auto flex flex-col gap-2.5">
        {!answered && (
          <Button className="w-full" onClick={onStart}>
            Start answering
          </Button>
        )}
        <p className="text-center text-[12px] text-text-muted">The link works for 7 days. One partner per test.</p>
      </div>
    </div>
  );
}

function DuoResult({ state, items, siteUrl }: { state: DuoState; items: DuoItem[]; siteUrl: string }) {
  const partner = state.partner!;
  const { pct, matched, clashed } = useMemo(() => agreement(state), [state]);
  const byId = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const label = (cid: string, oid: string | undefined) => byId.get(cid)?.options.find((o) => o.id === oid)?.label ?? "";
  const [sharing, setSharing] = useState(false);

  const share = async () => {
    const url = `/duo/${state.code}/card`;
    setSharing(true);
    try {
      const blob = await fetch(url).then((r) => r.blob());
      const file = new File([blob], "duo-test.jpg", { type: blob.type || "image/jpeg" });
      const text = `We’re ${pct}% in sync. Test yours: ${siteUrl}/duo`;
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text }).catch(() => {});
      else window.open(url, "_blank");
    } finally {
      setSharing(false);
    }
  };

  return (
    <div className={clsx(shell, "gap-3.5")}>
      <div
        className="rounded-[28px] p-5 text-center"
        style={{ background: "radial-gradient(120% 90% at 50% 0%,rgba(255,92,138,.35),transparent 60%),var(--surface-raised)" }}
      >
        <div className="flex justify-center">
          <Pair a={state.me} b={partner} size={56} />
        </div>
        <p className="mt-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-text-secondary">
          @{state.me.username} × @{partner.username} · {state.pack_name}
        </p>
        <p className="mt-1 text-[72px] font-bold leading-none tracking-[-0.05em] text-text-primary">{pct}%</p>
        <p className="mt-0.5 text-[18px] font-semibold text-text-primary">in sync</p>
        <p className="mt-2 text-[14px] text-text-secondary">{verdict(pct)}</p>
      </div>

      {clashed.length > 0 && (
        <>
          <p className="label-mono mt-0.5 text-danger">
            Your {Math.min(3, clashed.length) === 1 ? "biggest clash" : `${Math.min(3, clashed.length)} biggest clashes`}
          </p>
          {clashed.slice(0, 3).map((cid) => (
            <div key={cid} className="rounded-[16px] bg-surface px-3.5 py-3">
              <p className="text-[14px] font-semibold text-text-primary">{byId.get(cid)?.prompt}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-[13px] text-text-primary">
                {[
                  { p: state.me, l: label(cid, state.my_answers[cid]) },
                  { p: partner, l: label(cid, state.partner_answers?.[cid]) },
                ].map(({ p, l }) => (
                  <span key={p.id} className="flex items-center gap-1.5 rounded-full bg-background py-1 pl-1 pr-2.5">
                    <Avatar src={p.avatar} name={p.username} size={20} />
                    {l}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </>
      )}
      {matched.length > 0 && (
        <p className="text-[13px] text-text-secondary">
          <b className="text-success">Matched on {matched.length}:</b> {matched.map((cid) => label(cid, state.my_answers[cid])).join(", ")}
        </p>
      )}

      <div className="mt-auto flex gap-2">
        <Link
          href={`/duo/${state.code}/talk`}
          className="tap-scale inline-flex h-12 flex-1 items-center justify-center rounded-full bg-accent-fill text-[15px] font-semibold text-accent-contrast"
        >
          Fight about it
        </Link>
        <Button variant="secondary" onClick={share} disabled={sharing}>
          {sharing ? "…" : "Share"}
        </Button>
      </div>
      <Link href="/duo" className="text-center text-[14px] font-semibold text-text-secondary">
        Run it back with a new pack
      </Link>
    </div>
  );
}
