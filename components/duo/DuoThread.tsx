"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Avatar } from "@/components/ui/Avatar";
import { duoMessagesAction, sendDuoMessageAction, type DuoMessage } from "@/lib/actions/duo";
import type { DuoPerson } from "@/lib/duo";

export function DuoThread({
  code,
  testId,
  me,
  partner,
  clashes,
  initial,
}: {
  code: string;
  testId: string;
  me: DuoPerson;
  partner: DuoPerson;
  clashes: { prompt: string; mine: string; theirs: string }[];
  initial: DuoMessage[];
}) {
  const [messages, setMessages] = useState(initial);
  const [clash, setClash] = useState(0);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setInterval(async () => {
      const res = await duoMessagesAction(testId);
      if (res.ok) setMessages(res.data);
    }, 5000);
    return () => clearInterval(t);
  }, [testId]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || busy) return;
    setBusy(true);
    setError(null);
    const res = await sendDuoMessageAction(testId, draft);
    if (res.ok) {
      setMessages((m) => [...m, res.data]);
      setDraft("");
    } else setError(res.error);
    setBusy(false);
  };

  const c = clashes[clash];
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-120px)] w-full max-w-[560px] flex-col pb-[calc(var(--safe-bottom)+96px)]">
      <div className="flex h-12 items-center justify-between border-b border-border px-5">
        <Link href={`/duo/${code}`} className="text-[16px] text-text-secondary">
          ‹ Result
        </Link>
        <span className="rounded-full bg-surface-raised px-3 py-1.5 text-[15px] font-semibold text-text-primary">You × {partner.username}</span>
        <span className="w-14" />
      </div>
      <div className="flex flex-1 flex-col gap-3.5 px-5 pt-5">
        {c && (
          <button
            type="button"
            onClick={() => setClash((i) => (i + 1) % clashes.length)}
            className="rounded-[16px] border border-border bg-surface px-3.5 py-3 text-left"
            aria-label={clashes.length > 1 ? "Next clash" : undefined}
          >
            <p className="font-mono text-[11px] uppercase tracking-[0.1em] text-danger">
              Clash {clash + 1} of {clashes.length}
              {clashes.length > 1 ? " · tap for next" : ""}
            </p>
            <p className="mt-1 text-[15px] font-semibold text-text-primary">{c.prompt}</p>
            <p className="mt-1 text-[13px] text-text-secondary">
              You: {c.mine} · {partner.username}: {c.theirs}
            </p>
          </button>
        )}
        {messages.length === 0 && (
          <p className="py-6 text-center text-[14px] text-text-muted">Make your case. Only you two can see this.</p>
        )}
        {messages.map((m) => {
          const mine = m.user_id === me.id;
          const who = mine ? me : partner;
          return (
            <div key={m.id} className={clsx("flex items-end gap-2", mine && "flex-row-reverse")}>
              <Avatar src={who.avatar} name={who.username} size={26} />
              <span
                className={clsx(
                  "max-w-[75%] whitespace-pre-wrap break-words rounded-[18px] px-3.5 py-2.5 text-[14px] leading-[1.4]",
                  mine ? "bg-accent-fill text-accent-contrast" : "bg-surface-raised text-text-primary"
                )}
              >
                {m.body}
              </span>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      <form onSubmit={send} className="sticky bottom-[calc(var(--safe-bottom)+84px)] flex flex-col gap-2 bg-background px-5 pt-3">
        {error && <p className="text-[13px] text-danger">{error}</p>}
        <div className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={500}
            placeholder="Make your case…"
            aria-label="Message"
            className="h-11 flex-1 rounded-full border border-border-strong bg-transparent px-4 text-[14px] text-text-primary placeholder:text-text-muted focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Send"
            disabled={busy || !draft.trim()}
            className="tap-scale flex h-11 w-11 items-center justify-center rounded-full bg-accent-fill text-accent-contrast disabled:opacity-40"
          >
            ↑
          </button>
        </div>
        <p className="text-center text-[11.5px] text-text-muted">Only you two can see this.</p>
      </form>
    </div>
  );
}
